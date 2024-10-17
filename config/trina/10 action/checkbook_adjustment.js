function logmsg(msg) {
  common.getLogger("****************checkbook_adjustment.js****************").info(msg);
}

common.checkbook_adjustment = function($,checkbook_add_type){
  if (checkbook_add_type == 2) {
    //国内
    var checkbook_sql = "select * from tri_checkbook where business_type like '国内%' and is_need_adjustment in ('1','2') and user_defined4_icon_gid = 'TRINA.SEND_FAILED' and checkbook_id > '20210830'";
    var checkbook_list = $.queryService.jdbcTemplate.queryForList(checkbook_sql)
    logmsg("========checkbook_list=========" + checkbook_list);
    adjust_view($,checkbook_list)
  }else if (checkbook_add_type == 3) {
    //海外
    var checkbook_sql = "select * from tri_checkbook where business_type like '海外%' and is_need_adjustment in ('1','2') and user_defined4_icon_gid = 'TRINA.SEND_FAILED' and checkbook_id > '20210830'";
    var checkbook_list = $.queryService.jdbcTemplate.queryForList(checkbook_sql)
    logmsg("========checkbook_list=========" + checkbook_list);
    adjust_view($,checkbook_list)
  }
}


function adjust_view($,checkbook_list) {
  logmsg("=============adjust_view开始============")
  if (checkbook_list.size() > 0) {
    //有需要被调整的传送失败的对账单
    for (var i = 0; i < checkbook_list.length; i++) {
      // 1、循环每一条需要调整对账的失败对账单的头信息，查询本期生成对账单中，相同承运商、结算公司、business_type、币种、采购员的初始状态对账单
      var checkbook_new_sql = "select checkbook_id from tri_checkbook where servprov_id = '" + checkbook_list[i].servprov_id + "' and clearing_company = '"+ checkbook_list[i].clearing_company +"' and clearing_company_erpid = '"+ checkbook_list[i].clearing_company_erpid +"' and business_type = '"+ checkbook_list[i].business_type +"' and currency = '"+ checkbook_list[i].currency +"' and pur_audit_user = '"+ checkbook_list[i].pur_audit_user +"' and user_defined4_icon_gid = 'TRINA.SH_FIN_FIRST' and is_active='"+ checkbook_list[i].is_active +"' and checkbook_id like '"+ (new Date().toLocaleDateString()).replaceAll('-','') +"%'"
      logmsg("========checkbook_new_sql=========" + checkbook_new_sql);
      var checkbook_new_list = $.queryService.jdbcTemplate.queryForList(checkbook_new_sql)
      logmsg("========checkbook_new_list=========" + checkbook_new_list);

      if (checkbook_new_list.size() > 0) {
        // 本期生成对账单中，相同条件下有数据，则开始调整
        var checkbook_new_id_str = "'"+ checkbook_new_list[0].checkbook_id +"'"
        for (var j = 0; j < checkbook_new_list.length; j++) {
          if (j > 0) {
            checkbook_new_id_str = checkbook_new_id_str + ",'"+ checkbook_new_list[j].checkbook_id +"'"
          }
        }
        logmsg("========checkbook_new_id_str=========" + checkbook_new_id_str);

        // 2、循环每一条需要调整对账的失败对账单，查询checkbook_api_view找到负数的那一条数据
        var checkbook_api_view_sql = "select * from checkbook_api_view_new where checkbook_id = '"+ checkbook_list[i].checkbook_id + "'";
        logmsg("========checkbook_line2=========" + checkbook_api_view_sql);
        var checkbook_api_view_list = $.queryService.jdbcTemplate.queryForList(checkbook_api_view_sql);
        logmsg("========checkbook_api_view_list=========" + checkbook_api_view_list);

        var check_view_flag = false;
        for (var s = 0; s < checkbook_api_view_list.length; s++) {
          if (checkbook_api_view_list[s].cost < 0) {
            check_view_flag = true;
            break;
          }
        }
        if (check_view_flag) {
          var check_count = 0 //已调整完全api_view数量
          for (var k = 0; k < checkbook_api_view_list.length; k++) {
            logmsg("========checkbook_api_view_list.length1======" + checkbook_api_view_list.length)
            logmsg("========k======" + k)
            logmsg("========check_count1======" + check_count)
            // 查询金额调整明细表，查询对应会计科目等相同条件下，的已调整的金额；
            var checkbook_positive_detail_sql = "select * from tri_checkbook_positive_detail where checkbook_id = '"+ checkbook_list[i].checkbook_id +"' and clearing_company = '"+ checkbook_api_view_list[k].clearing_company +"'and currency = '"+ checkbook_api_view_list[k].currency +"' and servprov_id = '"+ checkbook_api_view_list[k].servprov_id +"' and pur_audit_user = '"+ checkbook_api_view_list[k].pur_audit_user +"' and erp_type = '"+ checkbook_api_view_list[k].erp_type +"' and charge_account = '"+ checkbook_api_view_list[k].charge_account +"' and accessorial_code_gid='"+ checkbook_api_view_list[k].accessorial_code_gid +"' and center_cost = '"+ checkbook_api_view_list[k].center_cost +"' and budget_id = '"+ checkbook_api_view_list[k].budget_id +"' and sale_type = '"+ checkbook_api_view_list[k].sale_type +"' and orig_clearing_company = '"+ checkbook_api_view_list[k].orig_clearing_company +"' and orig_clearing_company_erpid = '"+ checkbook_api_view_list[k].orig_clearing_company_erpid +"'";
            logmsg("========checkbook_positive_detail_sql=========" + checkbook_positive_detail_sql);
            var checkbook_positive_detail = $.queryService.jdbcTemplate.queryForList(checkbook_positive_detail_sql)
            logmsg("========checkbook_positive_detail=========" + checkbook_positive_detail);
            //2023-01-03 gaoyang 增加查询条件-原始结算公司/原始结算公司ERPid
            if (checkbook_positive_detail.size() <= 0) {
              checkbook_positive_detail_sql = "select * from tri_checkbook_positive_detail where checkbook_id = '"+ checkbook_list[i].checkbook_id +"' and clearing_company = '"+ checkbook_api_view_list[k].clearing_company +"'and currency = '"+ checkbook_api_view_list[k].currency +"' and servprov_id = '"+ checkbook_api_view_list[k].servprov_id +"' and pur_audit_user = '"+ checkbook_api_view_list[k].pur_audit_user +"' and erp_type = '"+ checkbook_api_view_list[k].erp_type +"' and charge_account = '"+ checkbook_api_view_list[k].charge_account +"' and accessorial_code_gid='"+ checkbook_api_view_list[k].accessorial_code_gid +"' and center_cost = '"+ checkbook_api_view_list[k].center_cost +"' and budget_id = '"+ checkbook_api_view_list[k].budget_id +"' and sale_type = '"+ checkbook_api_view_list[k].sale_type +"' and orig_clearing_company is null and orig_clearing_company_erpid is null";
              logmsg("========checkbook_positive_detail_sql====11=====" + checkbook_positive_detail_sql);
              checkbook_positive_detail = $.queryService.jdbcTemplate.queryForList(checkbook_positive_detail_sql)
              logmsg("========checkbook_positive_detail====11=====" + checkbook_positive_detail);
            }

            // 3、循环每一条传送ERP金额为负数的api_view
            // 3、循环每一条api_view的数据，并对照detail表相同条件的已调整金额，直到所有对账api_view全部调整完毕，才更新状态
            if (checkbook_api_view_list[k].cost > 0) {
              logmsg("========正======" + checkbook_api_view_list[k])
              // 3.1、为正时-因为是正数，所以调整时，应该直接调整对应金额
              var detail_cost = 0;
              if (checkbook_positive_detail.size() > 0) {
                logmsg("========正1======")
                // 3.1.1、已调整过
                detail_cost = checkbook_positive_detail[0].check_cost;
                logmsg("========detail_cost======" + detail_cost)
                logmsg("========checkbook_api_view_list[k].cost======" + checkbook_api_view_list[k].cost)
                logmsg("========正2======" + (detail_cost - checkbook_api_view_list[k].cost == 0))
                if (detail_cost - checkbook_api_view_list[k].cost == 0) {
                  // 已调整结束、正常不会出现下面的elseif的情况
                  logmsg("========正数调整1=========")
                  check_count++
                  continue;
                }else if (detail_cost - checkbook_api_view_list[k].cost < 0) {
                  logmsg("========正数调整2=========")
                  var check_cost = checkbook_api_view_list[k].cost - detail_cost

                  // 3.1.1.1、在本期查询相同条件的api_view
                  var positive_checkbook_api_view_sql = "select * from checkbook_api_view_new where clearing_company = '"+ checkbook_api_view_list[k].clearing_company +"' and currency = '"+ checkbook_api_view_list[k].currency +"' and servprov_id = '"+ checkbook_api_view_list[k].servprov_id +"' and pur_audit_user = '"+ checkbook_api_view_list[k].pur_audit_user +"' and erp_type = '"+ checkbook_api_view_list[k].erp_type +"' and charge_account = '"+ checkbook_api_view_list[k].charge_account +"' and center_cost = '"+ checkbook_api_view_list[k].center_cost +"' and budget_id = '"+ checkbook_api_view_list[k].budget_id +"' and sale_type = '"+ checkbook_api_view_list[k].sale_type +"'  and accessorial_code_gid = '"+ checkbook_api_view_list[k].accessorial_code_gid +"' and checkbook_id in ("+ checkbook_new_id_str +")";
                  logmsg("========positive_checkbook_api_view_sql=========" + positive_checkbook_api_view_sql);
                  var positive_checkbook_api_view_list = $.queryService.jdbcTemplate.queryForList(positive_checkbook_api_view_sql);
                  logmsg("========positive_checkbook_api_view_list=========" + positive_checkbook_api_view_list);

                  if (positive_checkbook_api_view_list.size() > 0) {
                    check_count++; //本条调整完毕，已调整数量+1
                    adjust_rec1($,check_cost,positive_checkbook_api_view_list[0],checkbook_api_view_list[k],2);
                    check_insert_detail($,check_cost,checkbook_api_view_list[k],checkbook_positive_detail,true);
                  }
                  continue;
                }else if (detail_cost - checkbook_api_view_list[k].cost > 0) {
                  logmsg("========正数调整3=========")
                  // 调整金额大于需要调整的金额，正常不会出现这种情况
                  check_count++; //本条调整完毕，已调整数量+1
                  continue;
                }
              }else {
                // 3.1.2、未调整过
                var check_cost = checkbook_api_view_list[k].cost;
                var positive_checkbook_api_view_sql = "select * from checkbook_api_view_new where clearing_company = '"+ checkbook_api_view_list[k].clearing_company +"' and currency = '"+ checkbook_api_view_list[k].currency +"' and servprov_id = '"+ checkbook_api_view_list[k].servprov_id +"' and pur_audit_user = '"+ checkbook_api_view_list[k].pur_audit_user +"' and erp_type = '"+ checkbook_api_view_list[k].erp_type +"' and charge_account = '"+ checkbook_api_view_list[k].charge_account +"' and center_cost = '"+ checkbook_api_view_list[k].center_cost +"' and budget_id = '"+ checkbook_api_view_list[k].budget_id +"' and sale_type = '"+ checkbook_api_view_list[k].sale_type +"' and accessorial_code_gid = '"+ checkbook_api_view_list[k].accessorial_code_gid +"' and checkbook_id in ("+ checkbook_new_id_str +")";
                logmsg("========positive_checkbook_api_view_sql=========" + positive_checkbook_api_view_sql);
                var positive_checkbook_api_view_list = $.queryService.jdbcTemplate.queryForList(positive_checkbook_api_view_sql);
                logmsg("========positive_checkbook_api_view_list=========" + positive_checkbook_api_view_list);

                if (positive_checkbook_api_view_list.size() > 0) {
                  check_count++; //本条调整完毕，已调整数量+1
                  adjust_rec1($,check_cost,positive_checkbook_api_view_list[0],checkbook_api_view_list[k],2);
                  check_insert_detail($,check_cost,checkbook_api_view_list[k],checkbook_positive_detail,false);
                }
              }
            }else if (checkbook_api_view_list[k].cost < 0) {
              logmsg("========负======" + checkbook_api_view_list[k])
              // 3.2、为负时
              var detail_cost = 0;
              var detail_flag = true;
              if (checkbook_positive_detail.size() > 0) {
                detail_cost = checkbook_positive_detail[0].check_cost;
              }else {
                detail_flag = false
              }
              var check_cost = checkbook_api_view_list[k].cost - detail_cost;
              if (check_cost == 0) {
                // 3.2.1、本条类型的已调整完毕
                check_count++; //本条调整完毕，已调整数量+1
                continue;
              }else if (check_cost < 0) {
                // 3.2.2、本条类型的未调整完毕--在本期查询相同条件的，且金额为正的api_view
                var positive_checkbook_api_view_sql = "select * from checkbook_api_view_new where clearing_company = '"+ checkbook_api_view_list[k].clearing_company +"' and currency = '"+ checkbook_api_view_list[k].currency +"' and servprov_id = '"+ checkbook_api_view_list[k].servprov_id +"' and pur_audit_user = '"+ checkbook_api_view_list[k].pur_audit_user +"' and erp_type = '"+ checkbook_api_view_list[k].erp_type +"' and charge_account = '"+ checkbook_api_view_list[k].charge_account +"' and center_cost = '"+ checkbook_api_view_list[k].center_cost +"' and budget_id = '"+ checkbook_api_view_list[k].budget_id +"' and sale_type = '"+ checkbook_api_view_list[k].sale_type +"' and accessorial_code_gid = '"+ checkbook_api_view_list[k].accessorial_code_gid +"' and cost > 0 and checkbook_id in ("+ checkbook_new_id_str +")";
                logmsg("========positive_checkbook_api_view_sql=========" + positive_checkbook_api_view_sql);
                var positive_checkbook_api_view_list = $.queryService.jdbcTemplate.queryForList(positive_checkbook_api_view_sql);
                logmsg("========positive_checkbook_api_view_list=========" + positive_checkbook_api_view_list);

                for (var p = 0; p < positive_checkbook_api_view_list.length; p++) {
                  if (check_cost + positive_checkbook_api_view_list[p].cost >= 0) {
                    // 3.2.3、循环至本条时，该类型的api_view对账调整完成，本次调整金额为check_cost
                    check_count++; //本条调整完毕，已调整数量+1
                    logmsg("========check_cost=========" + check_cost);
                    adjust_rec($,check_cost,positive_checkbook_api_view_list[p],checkbook_api_view_list[k],2);
                    detail_flag = check_insert_detail($,check_cost,checkbook_api_view_list[k],checkbook_positive_detail,detail_flag);
                    break;
                  }else {
                    // 3.2.4、循环至本条时，仅能对账部分，继续调整，本次调整金额为负的positive_checkbook_api_view_list[p].cost
                    check_cost = check_cost + positive_checkbook_api_view_list[p].cost;
                    logmsg("========positive_checkbook_api_view_list[p].cost=========" + positive_checkbook_api_view_list[p].cost);
                    adjust_rec($,0-positive_checkbook_api_view_list[p].cost,positive_checkbook_api_view_list[p],checkbook_api_view_list[k],2);
                    detail_flag = check_insert_detail($,0-positive_checkbook_api_view_list[p].cost,checkbook_api_view_list[k],checkbook_positive_detail,detail_flag);
                  }
                }
              }else {
                // 正常不会出现这种情况，仅做打印和记数
                logmsg("=========dayintest===========")
                check_count++
                continue;
              }
            }else {
              logmsg("=========为0===========")
              check_count++
              continue;
            }
          }
          logmsg("========check_count2======" + check_count)
          logmsg("========checkbook_api_view_list.length======" + checkbook_api_view_list.length)
          // 2023-02-01 gaoyang 优化调整完全状态判定条件
          // if (check_count == checkbook_api_view_list.length) {
          var check_sql = "select sum(check_cost) as sum_check_cost from tri_checkbook_positive_detail where checkbook_id = '"+ checkbook_list[i].checkbook_id +"'";
          logmsg("=============check_sql============" + check_sql);
          var check_list = $.queryService.jdbcTemplate.queryForList(check_sql);
          logmsg("=============check_list============" + check_list);
          logmsg("=============check_list.size(============" + check_list.size())

          if (check_list.size() > 0) {
            logmsg("=============checkbook_list[i].cost============" + checkbook_list[i].cost)
            logmsg("=============checkbook_list[i].cost============" + typeof(checkbook_list[i].cost))
            logmsg("=============check_list[0].sum_check_cost============" + check_list[0].sum_check_cost)
            logmsg("=============check_list[0].sum_check_cost============" + typeof(check_list[0].sum_check_cost))

            logmsg("=============check_list[0].sum_check_cost == checkbook_list[i].cost============" +(check_list[0].sum_check_cost == checkbook_list[i].cost))
            if (check_list[0].sum_check_cost == checkbook_list[i].cost || check_list[0].sum_check_cost.toString() == checkbook_list[i].cost.toString() ) {
              logmsg("=============checkbook_list[i].cost============" + checkbook_list[i].cost)
              //全部调整完毕，则调整本条checkbook的调整状态为3--全部调整完毕
              var update_sql_3= "update tri_checkbook set is_need_adjustment = '"+ 3 +"' where checkbook_id = '"+ checkbook_list[i].checkbook_id +"'"
              logmsg("=============update_sql_3============" + update_sql_3)
              $.queryService.jdbcTemplate.update(update_sql_3)
            }
          }
        }
      }
    }
  }
  logmsg("=============adjust_view结束============")
}

/*
  check_cost:调整金额
  row1:目标对账单api_view
  row2:需要被调整对账单api_view
  is_need_adjustment:调整状态
    1：未调整
    2：部分调整
    3：已调整
*/
function adjust_rec($,check_cost,row1,row2,is_need_adjustment) {
  logmsg("=============adjust_rec开始============")
  logmsg("=============check_cost============" + check_cost)
  logmsg("=============is_need_adjustment============" + is_need_adjustment)
  // 1、本次调整金额总数，更新至目标对账单checkbook头表上的alter_cost
  var update_checkbook_sql = "update tri_checkbook set alter_cost = nvl(alter_cost,0) + '"+ check_cost +"' where checkbook_id = '"+ row1.checkbook_id +"'"
  logmsg("=============update_checkbook_sql============" + update_checkbook_sql)
  $.queryService.jdbcTemplate.update(update_checkbook_sql)

  // 2、查询目标对账单row1的所有对应checkbook_line2，根据第一步分析出来的金额，分配到每一个正数的cl中
  var checkbook_line2_sql = "select id,cost,nvl(alter_cost,0),cost+nvl(alter_cost,0) cost_sum from tri_checkbook_line where checkbook_id = '"+ row1.checkbook_id +"' and pur_audit_user = '"+ row1.pur_audit_user +"' and clearing_company_erpid = '"+ row1.clearing_company +"' and business_type = '"+ row1.cmments.toString().split(',')[1] +"' and currency = '"+ row1.currency +"' and erp_type = '"+ row1.erp_type +"' and budget_id = '"+ row1.budget_id +"' and accessorial_code = '"+ row1.charge_account.toString().split('-')[2] +"' and center_cost = '"+ row1.center_cost +"' and sale_type = '"+ row1.sale_type  +"' and accessorial_code_gid = '"+ row1.accessorial_code_gid+"' and cost+nvl(alter_cost,0) > 0";
  logmsg("========checkbook_line2_sql=========" + checkbook_line2_sql);
  var checkbook_line2 = $.queryService.jdbcTemplate.queryForList(checkbook_line2_sql)
  logmsg("========checkbook_line2=========" + checkbook_line2);
  for (var q = 0; q < checkbook_line2.length; q++) {
    if (check_cost + checkbook_line2[q].cost_sum >= 0) {
      // 循环至本条时，对账调整完成，本次调整金额为check_cost
      logmsg("========check_cost=========" + check_cost);
      var update_sql1 = "update tri_checkbook_line set alter_cost = nvl(alter_cost,0) + '"+ check_cost +"',remark_cost = NVL2(remark_cost,remark_cost||';','')||'调整对账单["+ row2.checkbook_id +"]的金额["+ check_cost +"]' where id = '"+ checkbook_line2[q].id +"'";
      logmsg("========update_sql1=========" + update_sql1);
      $.queryService.jdbcTemplate.update(update_sql1);
      // 更新本次调整对账的日志表
      check_insert_log($,check_cost,row1.checkbook_id,row2.checkbook_id,is_need_adjustment,checkbook_line2[q].id)
      // 3、更新需要被调整对账单的checkbook头信息的状态和被调整金额总数
      var update_row2_sql = "update tri_checkbook set positive_cost = nvl(positive_cost,0) + '"+ check_cost +"',is_need_adjustment = '"+ is_need_adjustment +"' where checkbook_id = '"+ row2.checkbook_id +"'"
      logmsg("=============update_row2_sql============" + update_row2_sql)
      $.queryService.jdbcTemplate.update(update_row2_sql)
      break;
    }else {
      // 循环至本条时，仅能对账部分，继续调整，本次调整金额为负的checkbook_line2[q].cost_sum
      check_cost = check_cost + checkbook_line2[q].cost_sum;
      logmsg("========checkbook_line2[q].cost_sum=========" + checkbook_line2[q].cost_sum);
      var update_sql2 = "update tri_checkbook_line set alter_cost = nvl(alter_cost,0) - '"+ checkbook_line2[q].cost_sum +"',remark_cost = NVL2(remark_cost,remark_cost||';','')||'调整对账单["+ row2.checkbook_id +"]的金额[-"+ checkbook_line2[q].cost_sum +"]' where id = '"+ checkbook_line2[q].id +"'";
      logmsg("========update_sql2=========" + update_sql2);
      $.queryService.jdbcTemplate.update(update_sql2);
      // 更新本次调整对账的日志表
      check_insert_log($,0-checkbook_line2[q].cost_sum,row1.checkbook_id,row2.checkbook_id,is_need_adjustment,checkbook_line2[q].id)
      // 3、更新需要被调整对账单的checkbook头信息的状态和被调整金额总数
      var update_row2_sql = "update tri_checkbook set positive_cost = nvl(positive_cost,0) - '"+ checkbook_line2[q].cost_sum +"',is_need_adjustment = '"+ is_need_adjustment +"' where checkbook_id = '"+ row2.checkbook_id +"'"
      logmsg("=============update_row2_sql============" + update_row2_sql)
      $.queryService.jdbcTemplate.update(update_row2_sql)
    }
  }
  var nowdate = $.now();
  //自动提交修改
  $.queryService.createUpdate("checkbookmodel").eq("checkbook_id", row1.checkbook_id)
      .set("user_defined4_icon_gid", "TRINA.SH_FIN_NEW").set("checkbook_cost_upueser","TRINA.ADMIN").set("checkbook_cost_update",nowdate).update()
  $.queryService.createUpdate("checkbookmodel_line").eq("checkbook_id", row1.checkbook_id)
      .set("checkbook_cost_upueser","TRINA.ADMIN").set("checkbook_cost_update",nowdate).update()
  logmsg("=============adjust_rec结束============")
}

/*
  插入日志表function
  被调整对账单checkbook_id，目标对账单checkbook_id，本次调整金额，调整后原对账单调整状态，本次调整的目标checkbook_line的id
*/
function check_insert_log($,check_cost,row1_checkbook_id,row2_checkbook_id,is_need_adjustment,checkbook_line_id) {
  logmsg("=============check_insert_log开始============")
  var insert_sql = "insert into tri_checkbook_positive_log(id,checkbook_id1,checkbook_id2,checkbook_line_id,check_cost,is_need_adjustment,insert_date,insert_user,domain_name)values(TRI_SEQ_cb_positive_log_ID.nextval,'"+ row2_checkbook_id +"','"+ row1_checkbook_id +"','"+ checkbook_line_id +"','"+ check_cost +"','"+ is_need_adjustment +"',sysdate-1/3,'TRINA.ADMIN','TRINA')"
  $.queryService.jdbcTemplate.update(insert_sql)
  logmsg("=============check_insert_log结束============")
}

/*
  插入日志表金额调整表
  记录需要调整对账单的，对应会计科目等的已被调整金额
  被调整对账单checkbook_id，目标对账单checkbook_id，本次调整金额，调整后原对账单调整状态，本次调整的目标checkbook_line的id
*/
function check_insert_detail($,check_cost,checkbook_api_view_row,checkbook_positive_detail,detail_flag) {
  logmsg("=============check_insert_detail开始============")
  // checkbook_positive_detail.size() <= 0
  if (!detail_flag) {
    var insert_sql = "insert into tri_checkbook_positive_detail(id,checkbook_id,check_cost,clearing_company,currency,servprov_id,pur_audit_user,erp_type,charge_account,center_cost,budget_id,sale_type,insert_date,insert_user,domain_name,orig_clearing_company,orig_clearing_company_erpid,accessorial_code_gid)values(TRI_SEQ_cb_positive_detail_ID.nextval,'"+ checkbook_api_view_row.checkbook_id +"',"+ check_cost +",'"+ checkbook_api_view_row.clearing_company +"','"+ checkbook_api_view_row.currency +"','"+ checkbook_api_view_row.servprov_id +"','"+ checkbook_api_view_row.pur_audit_user +"','"+ checkbook_api_view_row.erp_type +"','"+ checkbook_api_view_row.charge_account +"','"+ checkbook_api_view_row.center_cost +"','"+ checkbook_api_view_row.budget_id +"','"+ checkbook_api_view_row.sale_type +"',sysdate-1/3,'TRINA.ADMIN','TRINA','"+ checkbook_api_view_row.orig_clearing_company +"','"+ checkbook_api_view_row.orig_clearing_company_erpid +"','"+ checkbook_api_view_row.accessorial_code_gid +"')"
    logmsg("=============insert_sql============" + insert_sql)
    $.queryService.jdbcTemplate.update(insert_sql);
  }else {
    var check_orig_sql = "select count(1) as countt from tri_checkbook_positive_detail where checkbook_id = '"+ checkbook_api_view_row.checkbook_id +"' and clearing_company = '"+ checkbook_api_view_row.clearing_company +"'and currency = '"+ checkbook_api_view_row.currency +"' and servprov_id = '"+ checkbook_api_view_row.servprov_id +"' and pur_audit_user = '"+ checkbook_api_view_row.pur_audit_user +"' and erp_type = '"+ checkbook_api_view_row.erp_type +"' and charge_account = '"+ checkbook_api_view_row.charge_account +"' and center_cost = '"+ checkbook_api_view_row.center_cost +"' and budget_id = '"+ checkbook_api_view_row.budget_id +"' and sale_type = '"+ checkbook_api_view_row.sale_type +"' and orig_clearing_company = '"+ checkbook_api_view_row.orig_clearing_company +"' and orig_clearing_company_erpid = '"+ checkbook_api_view_row.orig_clearing_company_erpid +"' and accessorial_code_gid='"+ checkbook_api_view_row.accessorial_code_gid +"'";
    logmsg("=============check_orig_sql============" + check_orig_sql)
    var check_orig_list = $.queryService.jdbcTemplate.queryForList(check_orig_sql);
    logmsg("=============check_orig_list============" + check_orig_list)
    if (check_orig_list[0].countt > 0) {
      var update_detail_sql = "update tri_checkbook_positive_detail set check_cost = nvl(check_cost,0) + "+ check_cost +", update_user = 'TRINA.ADMIN', update_date = sysdate - 1/3 where checkbook_id = '"+ checkbook_api_view_row.checkbook_id +"' and clearing_company = '"+ checkbook_api_view_row.clearing_company +"'and currency = '"+ checkbook_api_view_row.currency +"' and servprov_id = '"+ checkbook_api_view_row.servprov_id +"' and pur_audit_user = '"+ checkbook_api_view_row.pur_audit_user +"' and erp_type = '"+ checkbook_api_view_row.erp_type +"' and charge_account = '"+ checkbook_api_view_row.charge_account +"' and center_cost = '"+ checkbook_api_view_row.center_cost +"' and budget_id = '"+ checkbook_api_view_row.budget_id +"' and sale_type = '"+ checkbook_api_view_row.sale_type +"' and orig_clearing_company = '"+ checkbook_api_view_row.orig_clearing_company +"' and orig_clearing_company_erpid = '"+ checkbook_api_view_row.orig_clearing_company_erpid +"'  and accessorial_code_gid='"+ checkbook_api_view_row.accessorial_code_gid +"'";
      logmsg("=============update_detail_sql============" + update_detail_sql)
      $.queryService.jdbcTemplate.update(update_detail_sql)
    }else {
      var update_detail_sql = "update tri_checkbook_positive_detail set check_cost = nvl(check_cost,0) + "+ check_cost +", update_user = 'TRINA.ADMIN', update_date = sysdate - 1/3 where checkbook_id = '"+ checkbook_api_view_row.checkbook_id +"' and clearing_company = '"+ checkbook_api_view_row.clearing_company +"'and currency = '"+ checkbook_api_view_row.currency +"' and servprov_id = '"+ checkbook_api_view_row.servprov_id +"' and pur_audit_user = '"+ checkbook_api_view_row.pur_audit_user +"' and erp_type = '"+ checkbook_api_view_row.erp_type +"' and charge_account = '"+ checkbook_api_view_row.charge_account +"' and center_cost = '"+ checkbook_api_view_row.center_cost +"' and budget_id = '"+ checkbook_api_view_row.budget_id +"' and sale_type = '"+ checkbook_api_view_row.sale_type +"' and orig_clearing_company is null and orig_clearing_company_erpid is null";
      logmsg("=============update_detail_sql============" + update_detail_sql)
      $.queryService.jdbcTemplate.update(update_detail_sql)
    }
  }
  logmsg("=============check_insert_detail结束============")
  return true
}

function adjust_rec1($,check_cost,row1,row2,is_need_adjustment) {
  //调整失败对账单中的正数金额，直接将金额调整到找到的第一条checkbook_line中
  logmsg("=============adjust_rec开始============")
  logmsg("=============check_cost============" + check_cost)
  logmsg("=============is_need_adjustment============" + is_need_adjustment)
  // 1、本次调整金额总数，更新至目标对账单checkbook头表上的alter_cost
  var update_checkbook_sql = "update tri_checkbook set alter_cost = nvl(alter_cost,0) + '"+ check_cost +"' where checkbook_id = '"+ row1.checkbook_id +"'"
  logmsg("=============update_checkbook_sql============" + update_checkbook_sql)
  $.queryService.jdbcTemplate.update(update_checkbook_sql)

  // 2、查询目标对账单row1的所有对应checkbook_line2，直接将金额调整到找到的第一条checkbook_line中
  var checkbook_line2_sql = "select id,cost,nvl(alter_cost,0),cost+nvl(alter_cost,0) cost_sum from tri_checkbook_line where checkbook_id = '"+ row1.checkbook_id +"' and pur_audit_user = '"+ row1.pur_audit_user +"' and clearing_company_erpid = '"+ row1.clearing_company +"' and business_type = '"+ row1.cmments.toString().split(',')[1] +"' and currency = '"+ row1.currency +"' and erp_type = '"+ row1.erp_type +"' and budget_id = '"+ row1.budget_id +"' and accessorial_code = '"+ row1.charge_account.toString().split('-')[2] +"' and center_cost = '"+ row1.center_cost +"' and sale_type = '"+ row1.sale_type +"' and accessorial_code_gid = '"+ row1.accessorial_code_gid+"' ";
  logmsg("========checkbook_line2_sql=========" + checkbook_line2_sql);
  var checkbook_line2 = $.queryService.jdbcTemplate.queryForList(checkbook_line2_sql)
  logmsg("========checkbook_line2=========" + checkbook_line2);

  // 循环至本条时，对账调整完成，本次调整金额为check_cost
  if (checkbook_line2.size() > 0) {
    logmsg("========check_cost=========" + check_cost);
    var update_sql1 = "update tri_checkbook_line set alter_cost = nvl(alter_cost,0) + '"+ check_cost +"',remark_cost = NVL2(remark_cost,remark_cost||';','')||'调整对账单["+ row2.checkbook_id +"]的金额["+ check_cost +"]' where id = '"+ checkbook_line2[0].id +"'";
    logmsg("========update_sql1=========" + update_sql1);
    $.queryService.jdbcTemplate.update(update_sql1);
    // 更新本次调整对账的日志表
    check_insert_log($,check_cost,row1.checkbook_id,row2.checkbook_id,is_need_adjustment,checkbook_line2[0].id)
    // 3、更新需要被调整对账单的checkbook头信息的状态和被调整金额总数
    var update_row2_sql = "update tri_checkbook set positive_cost = nvl(positive_cost,0) + '"+ check_cost +"',is_need_adjustment = '"+ is_need_adjustment +"' where checkbook_id = '"+ row2.checkbook_id +"'"
    logmsg("=============update_row2_sql============" + update_row2_sql)
    $.queryService.jdbcTemplate.update(update_row2_sql)
    logmsg("=============adjust_rec结束============");
  }else {
    // 不存在这种情况，仅做个日志打印
    logmsg("=========正数调整，找不到对应checkbook_line======");
  }

  var nowdate = $.now();
  //自动提交修改
  $.queryService.createUpdate("checkbookmodel").eq("checkbook_id", row1.checkbook_id)
      .set("user_defined4_icon_gid", "TRINA.SH_FIN_NEW").set("checkbook_cost_upueser","TRINA.ADMIN").set("checkbook_cost_update",nowdate).update()
  $.queryService.createUpdate("checkbookmodel_line").eq("checkbook_id", row1.checkbook_id)
      .set("checkbook_cost_upueser","TRINA.ADMIN").set("checkbook_cost_update",nowdate).update()
}

tasks.checkbook_adjustment_hw = function($){
  common.checkbook_adjustment($,3)
}

tasks.checkbook_adjustment_cn = function($){
  common.checkbook_adjustment($,2)
}
