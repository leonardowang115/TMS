var _costSave = function ($,shipment_cost_seqno,shipment_gid,cost_type,accessorial_code_gid,cost,cost_gid,tracking_number,clearing_company,clearing_company_erpid,clearing_company_internal,cost_center,is_abnormal_fee){
  var queryService = $.queryService
  var msg
  //基础必填校验
  if (_isNullOrEmpty(accessorial_code_gid)){
    throw '费用类型不得为空'
  }
  if (cost_type =='B'){
	throw '基础费用不能修改'
  }
  if (_isNullOrEmpty(cost)){
    throw '费用金额不得为空'
  }
  if(isNaN(cost)){
	  throw '费用金额必须为数字'
  }
  if (_isNullOrEmpty(cost_gid)){
    throw '币种不得为空'
  }
  var shipment_verify  =  $.queryService.select("shipment")
    .eq("shipment_gid",shipment_gid)
    .find()
  if (cost_type == 'A'){
    if (!(((shipment_verify.user_defined6_icon_gid == null || shipment_verify.user_defined6_icon_gid == '') && (shipment_verify.user_defined4_icon_gid == 'TRINA.SH_FIN_NEW' || shipment_verify.user_defined4_icon_gid == 'TRINA.SH_LOG_REJECT' || shipment_verify.user_defined4_icon_gid == 'TRINA.SH_PUR_REJECT')) || (shipment_verify.user_defined6_icon_gid == 'TRINA.SER_AUDIT'))) {
	  // if ((shipment_verify.user_defined6_icon_gid == null && shipment_verify.user_defined4_icon_gid != 'TRINA.SH_FIN_NEW' && shipment_verify.user_defined4_icon_gid != 'TRINA.SH_LOG_REJECT' && shipment_verify.user_defined4_icon_gid != 'TRINA.SH_PUR_REJECT') || (shipment_verify.user_defined6_icon_gid != 'TRINA.SER_AUDIT' && shipment_verify.user_defined6_icon_gid != null)){
      //兼容user_defined6_icon_gid新数据
		throw '仅允许[处理状态=承运商]时可新增或调整费用'
	  }
  }else if (shipment_verify.user_defined4_icon_gid != 'TRINA.SH_FIN_APPROVED' && cost_type == 'C'){
		throw '仅允许审核通过完成后进行补差调整'
	  }

  var nextvalSql ="select "+cost+" /exchange_rate as base  from currency_exchange_rate where from_currency_gid='USD' and to_currency_gid= '"+cost_gid+"' and exchange_rate_gid='TRINA_DEFAULT'"+
				  "union all " +
				  "select "+cost+" *exchange_rate as base  from currency_exchange_rate where from_currency_gid='"+cost_gid+"' and to_currency_gid= 'USD' and exchange_rate_gid='TRINA_DEFAULT'"
  var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
  if (_isNullOrEmpty(nextvalList.get(0).get("base"))){
	  var cost_base =0
	  throw "Missing Exchange Rate for "+cost_gid;
  }else{
	  var cost_base =nextvalList.get(0).get("base")
  }

  nextvalSql = "select SHIPMENT_COST_SEQUENCE.NEXTVAL nextval from dual"
  nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
  var new_shipment_cost_seqno = nextvalList.get(0).get("nextval")
  var new_shipment_cost = common.hashMap()
  new_shipment_cost.put('shipment_cost_seqno',new_shipment_cost_seqno)
  new_shipment_cost.put('shipment_gid', shipment_gid)
  new_shipment_cost.put('cost_type', cost_type)
  new_shipment_cost.put('cost',cost)
  new_shipment_cost.put('cost_gid', cost_gid)
  new_shipment_cost.put('cost_base', cost_base)
  new_shipment_cost.put('accessorial_code_gid', accessorial_code_gid)
  new_shipment_cost.put('tracking_number', tracking_number)
  new_shipment_cost.put('is_weighted', 'N')
  new_shipment_cost.put('exchange_rate_gid','TRINA_DEFAULT')
  new_shipment_cost.put('is_cost_fixed','N')
  new_shipment_cost.put('process_as_flow_thru','N')
  new_shipment_cost.put('domain_name','TRINA')
  new_shipment_cost.put('user_defined4_icon_gid','TRINA.SH_FIN_NEW')
  new_shipment_cost.put('clearing_company',clearing_company)
  new_shipment_cost.put('clearing_company_erpid',clearing_company_erpid)
  new_shipment_cost.put('clearing_company_internal',clearing_company_internal)//FOB陆运
  new_shipment_cost.put('cost_center',cost_center)//FOB陆运
  new_shipment_cost.put('user_defined6_icon_gid','TRINA.SER_AUDIT')//FOB陆运
  new_shipment_cost.put('is_abnormal_fee',common.isNullOrEmpty(is_abnormal_fee)?"0":is_abnormal_fee)//是否费用异常
  $.queryService.insert("shipment_cost",new_shipment_cost)

  if (_isNullOrEmpty(shipment_cost_seqno)){
    msg = '新增费用成功'
  }else {
    var old_shipment_cost = $.queryService.select("shipment_cost")
      .eq("shipment_cost_seqno",shipment_cost_seqno)
      .find()

    //2021-05-07 gaoyang 因引入新的状态-处理人，舍弃原switch语句，采用if-else
    // switch (shipment_verify.user_defined4_icon_gid) {
    //   case  'TRINA.SH_FIN_NEW':
    //       //原费用调整为0，原始费用增加至备注
    //       old_shipment_cost.put('tracking_number',((old_shipment_cost.tracking_number)?(old_shipment_cost.tracking_number+'  ;'):'') + ' Old Value  =  '+old_shipment_cost.cost)
    //       old_shipment_cost.put('cost','0')
    //       old_shipment_cost.put('cost_base','0')
    //
    //       if (!($.queryService.update("shipment_cost",old_shipment_cost,'tracking_number','cost','cost_base'))) {
    //           throw ($.getProject().getMessageSourceAccessor().getMessage("response.found_no_records"))
    //       }
    //       msg= '费用调整成功'
    //   break;
	  // case  'TRINA.SH_LOG_REJECT':
    //       //原费用调整为0，原始费用增加至备注
    //       old_shipment_cost.put('tracking_number',((old_shipment_cost.tracking_number)?(old_shipment_cost.tracking_number+'  ;'):'') + ' Old Value  =  '+old_shipment_cost.cost)
    //       old_shipment_cost.put('cost','0')
    //       old_shipment_cost.put('cost_base','0')
    //
    //       if (!($.queryService.update("shipment_cost",old_shipment_cost,'tracking_number','cost','cost_base'))) {
    //           throw ($.getProject().getMessageSourceAccessor().getMessage("response.found_no_records"))
    //       }
    //       msg= '费用调整成功'
    //   break;
	  // case  'TRINA.SH_PUR_REJECT':
    //       //原费用调整为0，原始费用增加至备注
    //       old_shipment_cost.put('tracking_number',((old_shipment_cost.tracking_number)?(old_shipment_cost.tracking_number+'  ;'):'') + ' Old Value  =  '+old_shipment_cost.cost)
    //       old_shipment_cost.put('cost','0')
    //       old_shipment_cost.put('cost_base','0')
    //
    //       if (!($.queryService.update("shipment_cost",old_shipment_cost,'tracking_number','cost','cost_base'))) {
    //           throw ($.getProject().getMessageSourceAccessor().getMessage("response.found_no_records"))
    //       }
    //       msg= '费用调整成功'
    //   break;
    //   case 'TRINA.SH_FIN_APPROVED' :
    //       //保存红冲
    //       var reverse_cost =  old_shipment_cost
    //       var nextvalSql = "select SHIPMENT_COST_SEQUENCE.NEXTVAL nextval from dual"
    //       var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
    //       var new_shipment_cost_seqno = nextvalList.get(0).get("nextval")
    //       reverse_cost.put('shipment_cost_seqno',new_shipment_cost_seqno)
    //       reverse_cost.put('cost_type', cost_type)
    //       reverse_cost.put('cost', (-1)*(reverse_cost.cost))
    //       reverse_cost.put('cost_base',(-1)*(reverse_cost.cost_base))
    //       reverse_cost.put('tracking_number', 'Auto Write Off, ID: '+ shipment_cost_seqno )
    //       $.queryService.insert("shipment_cost",reverse_cost)
    //       msg= '补差调整成功(自动生成红冲)'
    //   break;
    //   default:
    //     throw 'Unknown Settlement Status';
    // }

    if (shipment_verify.user_defined6_icon_gid == 'TRINA.SH_FIN_APPROVED'){
      //保存红冲
      var reverse_cost =  old_shipment_cost
      var nextvalSql = "select SHIPMENT_COST_SEQUENCE.NEXTVAL nextval from dual"
      var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
      var new_shipment_cost_seqno = nextvalList.get(0).get("nextval")
      reverse_cost.put('shipment_cost_seqno',new_shipment_cost_seqno)
      reverse_cost.put('cost_type', cost_type)
      reverse_cost.put('cost', (-1)*(reverse_cost.cost))
      reverse_cost.put('cost_base',(-1)*(reverse_cost.cost_base))
      reverse_cost.put('tracking_number', 'Auto Write Off, ID: '+ shipment_cost_seqno )
      reverse_cost.put('clearing_company',clearing_company)
      reverse_cost.put('clearing_company_erpid',clearing_company_erpid)
      reverse_cost.put('clearing_company_internal',clearing_company_internal)//FOB陆运
      reverse_cost.put('cost_center',cost_center)//FOB陆运
      reverse_cost.put('is_abnormal_fee',common.isNullOrEmpty(is_abnormal_fee)?"0":is_abnormal_fee)//是否费用异常
      $.queryService.insert("shipment_cost",reverse_cost)
      msg= '补差调整成功(自动生成红冲)'
	  }else if (shipment_verify.user_defined6_icon_gid == 'TRINA.SER_AUDIT') {
      // 原费用调整为0，原始费用增加至备注
      old_shipment_cost.put('tracking_number',((old_shipment_cost.tracking_number)?(old_shipment_cost.tracking_number+'  ;'):'') + ' Old Value  =  '+old_shipment_cost.cost)
      old_shipment_cost.put('cost','0')
      old_shipment_cost.put('cost_base','0')
      old_shipment_cost.put('is_abnormal_fee',common.isNullOrEmpty(is_abnormal_fee)?"0":is_abnormal_fee)//是否费用异常


        if (!($.queryService.update("shipment_cost",old_shipment_cost,'tracking_number','cost','cost_base','is_abnormal_fee'))) {
          throw ($.getProject().getMessageSourceAccessor().getMessage("response.found_no_records"))
      }
      msg= '费用调整成功'
    }else {
      throw 'Unknown Settlement Status';
    }
  }

  //重新合计
  if (!(_costSum($,shipment_gid,cost_type))){
    throw '附加费用合计失败'
  }

  return msg
}



//费用合计函数，  后续考虑统一换成彭春的 XX_D_SHIPMENT_COST_DEL 存储过程
var _costSum = function ($,shipment_gid,cost_type){
var queryService = $.queryService

var sum_base = 0
var sum_actual = 0

var shipment = $.queryService.select("shipment")
  .eq("shipment_gid",shipment_gid)
  .find()

switch (cost_type) {
    case 'A':
      var cost_list = $.queryService.select("shipment_cost")
        .eq("shipment_gid",shipment_gid)
        .notIn("cost_type",'C,O')
        .findAll()
      break;
    case 'C':
      var cost_list = $.queryService.select("shipment_cost")
        .eq("shipment_gid",shipment_gid)
        .eq("cost_type",cost_type)
        .findAll()
      break;
    default:
      throw 'Unknown Sum type';
  }




cost_list.forEach(function(cost_line){
  if (cost_line.cost_gid == 'USD') {
    var currency_exchange_rate2Base = 1
  } else {
    var currency_exchange_rate = $.queryService.select("currency_exchange_rate")
      .eq("from_currency_gid",cost_line.cost_gid)
      .eq("to_currency_gid",'USD')
      .eq("exchange_rate_gid","TRINA_DEFAULT")//ERP费率
      .le("effective_date",shipment.start_time)
      .orderBy("effective_date","DESC")
      .findAll()
    // if (_isNullOrEmpty(currency_exchange_rate)){
      if (currency_exchange_rate.size() <= 0){
      throw "Missing Exchange Rate for "+cost_line.cost_gid
    }
    var currency_exchange_rate2Base = currency_exchange_rate[0].exchange_rate
  }

  if (cost_line.cost_gid == shipment.t_actual_cost_currency_gid) {
    var currency_exchange_rate2Actual = 1
  } else {
    var currency_exchange_rate = $.queryService.select("currency_exchange_rate")
      .eq("from_currency_gid",cost_line.cost_gid)
      .eq("to_currency_gid",shipment.t_actual_cost_currency_gid)
      .eq("exchange_rate_gid","TRINA_DEFAULT")//ERP费率
      .le("effective_date",shipment.start_time)
      .orderBy("effective_date","DESC")
      .findAll()
    // if (_isNullOrEmpty(currency_exchange_rate)){
    if (currency_exchange_rate.size() <= 0) {
      throw "Missing Exchange Rate for "+cost_line.cost_gid
    }
    var currency_exchange_rate2Actual = currency_exchange_rate[0].exchange_rate
  }

  // if (_isNullOrEmpty(currency_exchange_rate2Base)  || _isNullOrEmpty(currency_exchange_rate2Actual) ){
  //   throw "Missing Exchange Rate for "+cost_line.cost_gid
  // }

  sum_base  = sum_base +   (cost_line.cost * currency_exchange_rate2Base)
  sum_actual = sum_actual  + (cost_line.cost * currency_exchange_rate2Actual)
})


switch (cost_type) {
    case 'A':
      // var t_actual_cost_currency_gid_rate = $.queryService.select("currency_exchange_rate")
      //   .eq("from_currency_gid",'USD')
      //   .eq("to_currency_gid",shipment.t_actual_cost_currency_gid)
      //   .find()
      // if (_isNullOrEmpty(t_actual_cost_currency_gid_rate)){
      //   throw "Missing Exchange Rate for "+shipment.t_actual_cost_currency_gid
      // }

      shipment.put('total_actual_cost_base',sum_base)
      shipment.put('total_actual_cost',(sum_actual.toFixed(3)))
      if (!($.queryService.update("shipment",shipment,'total_actual_cost_base','total_actual_cost'))) {
          throw ($.getProject().getMessageSourceAccessor().getMessage("response.found_no_records"))
      }
      break;
    case 'C':
      shipment.put('attribute_currency1',sum_actual.toFixed(3))
      if (!($.queryService.update("shipment",shipment,'attribute_currency1'))) {
          throw ($.getProject().getMessageSourceAccessor().getMessage("response.found_no_records"))
      }
      break;
    default:
      throw 'Unknown Sum type';
  }

return true
}

actions.a_cost_del = function($, namespace, request, response){
	var queryName = namespace;
    var actionData = request.body
    var query = $.query(queryName);
    var rows = actionData.selectedRows
    var queryService = $.queryService
    var row = rows[0]
	if (row.cost_type == 'B'){
		throw "基础费用不能删除"
	}
	if(_isNullOrEmpty(row.shipment_cost_seqno)){
		throw "请选中数据编辑后，再点删除"
	}
  //210913 gaoyang 费用明细扩展表查询并删除
  var image_check = $.queryService.select("shipment_cost_image").eq("id",row.shipment_cost_seqno).eq("shipment_cost_seqno",row.shipment_cost_seqno).findAll();
  if (image_check.size() > 0) {
      $.queryService.delete("shipment_cost_image",row.shipment_cost_seqno);
  }
	if (!($.queryService.delete("shipment_cost",row.shipment_cost_seqno))) {
          throw ($.getProject().getMessageSourceAccessor().getMessage("response.found_no_records"))
      }

	if (!(_costSum($,row.shipment_gid,row.cost_type))){
    throw '附加费用合计失败'
  }
}
actions.a_cost_del.namespace = 'shipment_costQuery'
actions.a_cost_del.action = 'a_cost_del'


actions.a_cost_save = function($, namespace, request, response) {
    var queryName = namespace;
    var actionData = request.body
    var query = $.query(queryName);
    var rows = actionData.selectedRows
    var queryService = $.queryService
    var row = rows[0]
    logmsg("=========row========" + row)
    var shipments = $.queryService.select("shipment").eq("shipment_gid",row.shipment_gid).findAll();
    if (shipments.size() > 0) {
      if (shipments[0].t_actual_cost_currency_gid != row.cost_gid) {
        //21-07-08 zhenmeng 币种匹配验证排除  'TRINA.AIR' 'TRINA.LCL' 两种车型的限制
        if ((shipments[0].first_equipment_group_gid != 'TRINA.AIR' && shipments[0].first_equipment_group_gid != 'TRINA.LCL')) {
           if (shipments[0].inco_term_gid != 'FOB'){
              // && shipments[0].attribute_number5 == 1
           // }else {
             throw '选择的费用币种和勾选数据的费用币种不一致'
           }
        }
      }
    }

    var clearing_company_erpid = ''
    if (!_isNullOrEmpty(row.clearing_company)) {
      var erp_id = $.queryService.select("erp_id").eq("code",row.clearing_company).findAll();
      if (shipments[0].inco_term_gid=='FOB' && shipments[0].attribute_number5 == 1) {
        //2022-08-04 gaoyang FOB陆运业务录入费用处理
        //查询内部结算公司
        var clearing_company_internal_sql = "select MAX(t.DES) as des from TRI_BASEMODEL t where t.QUERY_TYPE = 'DEST_LOC_TO_CLEARING_COMPANY_INTERNAL' and t.SOU1 = (select GLOG_UTIL.remove_domain(MAX(s.DEST_LOCATION_GID)) from shipment s JOIN ORDER_MOVEMENT OM ON S.SHIPMENT_GID = OM.SHIPMENT_GID JOIN ORDER_RELEASE_LINE ORL ON OM.ORDER_RELEASE_GID = ORL.ORDER_RELEASE_GID WHERE S.SHIPMENT_GID = '"+ row.shipment_gid +"')";
        var clearing_company_internal_list = $.queryService.jdbcTemplate.queryForList(clearing_company_internal_sql);
        var clearing_company_internal = "";
        if (clearing_company_internal_list.size() > 0) {
          clearing_company_internal = clearing_company_internal_list[0].des;
        }
        //查询成本中心
        var cost_center_sql = "SELECT NVL(MAX(T.DES),'N') as des FROM TRI_BASEMODEL T WHERE T.QUERY_TYPE = 'CLEARING_COMPANY_INTERNAL_PKG_ITEM_XID_TO_COST_CENTER' AND T.SOU1 = '"+ clearing_company_internal +"' AND T.SOU2 = (SELECT NVL(GLOG_UTIL.remove_domain(MAX(ORL.PACKAGED_ITEM_GID)),'DEFAULT') FROM SHIPMENT S JOIN ORDER_MOVEMENT OM ON S.SHIPMENT_GID = OM.SHIPMENT_GID JOIN TRI_OR_PACKAGED_ITEM ORL ON OM.ORDER_RELEASE_GID = ORL.ORDER_RELEASE_GID WHERE S.SHIPMENT_GID = '"+ row.shipment_gid +"')";
        var cost_center_list = $.queryService.jdbcTemplate.queryForList(cost_center_sql);
        var cost_center = "";
        if (cost_center_list.size() > 0) {
          cost_center = cost_center_list[0].des;
        }
        //查询erp_id
        var erp_id_in = $.queryService.select("erp_id").eq("code",clearing_company_internal).findAll();
        if (row.accessorial_code_gid__accessorial_code_xid == '内陆运费') {
          row.cost_center = '0';  //成本中心为0
          row.clearing_company_internal = clearing_company_internal;
          clearing_company_erpid = erp_id[0].id;
        }else if (row.accessorial_code_gid__accessorial_code_xid == '其他费用') {
          row.cost_center = '0';
          row.clearing_company_internal = clearing_company_internal;
          clearing_company_erpid = erp_id[0].id;
        }else if (row.accessorial_code_gid__accessorial_code_xid == '海外内陆运费') {
          row.cost_center = cost_center;
          row.clearing_company_internal = "";
          row.clearing_company = clearing_company_internal;
          clearing_company_erpid = erp_id_in.size() > 0 ? erp_id_in[0].id : "";
        }else if (row.accessorial_code_gid__accessorial_code_xid == '其他海外内陆运费') {
          row.cost_center = cost_center;
          row.clearing_company_internal = "";
          row.clearing_company = clearing_company_internal;
          clearing_company_erpid = erp_id_in.size() > 0 ? erp_id_in[0].id : "";
        }else {
          row.cost_center = '0';
          row.clearing_company_internal = clearing_company_internal;
          clearing_company_erpid = erp_id[0].id;
        }
      }else {
        clearing_company_erpid = erp_id[0].id;
      }
    }else {
      if (shipments[0].inco_term_gid=='FOB' && shipments[0].attribute_number5 == 1) {
        throw 'FOB陆运费用录入，结算公司不能为空'
      }
    }

    var responseMessage = _costSave($,row.shipment_cost_seqno,row.shipment_gid,row.cost_type,row.accessorial_code_gid,row.cost,row.cost_gid,row.tracking_number,row.clearing_company,clearing_company_erpid,row.clearing_company_internal,row.cost_center,row.is_abnormal_fee_label)

  response.message = responseMessage

}
actions.a_cost_save.namespace = 'shipment_costQuery'
actions.a_cost_save.action = 'a_cost_save'


actions.c_cost_save = function($, namespace, request, response) {

    var queryName = namespace;
    var actionData = request.body
    var query = $.query(queryName);
    var rows = actionData.selectedRows
    var queryService = $.queryService
    var row = rows[0]
    logmsg("=========row========" + row)
    var shipments = $.queryService.select("shipment").eq("shipment_gid",row.shipment_gid).findAll();
    if (shipments.size() > 0) {
      if (shipments[0].t_actual_cost_currency_gid != row.cost_gid) {
         if (shipments[0].inco_term_gid != 'FOB'){
            // && shipments[0].attribute_number5 == 1
         // }else {
           throw '选择的费用币种和勾选数据的费用币种不一致'
         }
      }
    }

    var clearing_company_erpid = ''
    if (!_isNullOrEmpty(row.clearing_company)) {
      var erp_id = $.queryService.select("erp_id").eq("code",row.clearing_company).findAll();
      if (shipments[0].inco_term_gid=='FOB' && shipments[0].attribute_number5 == 1) {
        //2022-08-04 gaoyang FOB陆运业务录入费用处理
        //查询内部结算公司
        var clearing_company_internal_sql = "select MAX(t.DES) as des from TRI_BASEMODEL t where t.QUERY_TYPE = 'DEST_LOC_TO_CLEARING_COMPANY_INTERNAL' and t.SOU1 = (select GLOG_UTIL.remove_domain(MAX(s.DEST_LOCATION_GID)) from shipment s JOIN ORDER_MOVEMENT OM ON S.SHIPMENT_GID = OM.SHIPMENT_GID JOIN ORDER_RELEASE_LINE ORL ON OM.ORDER_RELEASE_GID = ORL.ORDER_RELEASE_GID WHERE S.SHIPMENT_GID = '"+ row.shipment_gid +"')";
        var clearing_company_internal_list = $.queryService.jdbcTemplate.queryForList(clearing_company_internal_sql);
        var clearing_company_internal = "";
        if (clearing_company_internal_list.size() > 0) {
          clearing_company_internal = clearing_company_internal_list[0].des;
        }
        //查询成本中心
        var cost_center_sql = "SELECT NVL(MAX(T.DES),'N') as des FROM TRI_BASEMODEL T WHERE T.QUERY_TYPE = 'CLEARING_COMPANY_INTERNAL_PKG_ITEM_XID_TO_COST_CENTER' AND T.SOU1 = '"+ clearing_company_internal +"' AND T.SOU2 = (SELECT NVL(GLOG_UTIL.remove_domain(MAX(ORL.PACKAGED_ITEM_GID)),'DEFAULT') FROM SHIPMENT S JOIN ORDER_MOVEMENT OM ON S.SHIPMENT_GID = OM.SHIPMENT_GID JOIN TRI_OR_PACKAGED_ITEM ORL ON OM.ORDER_RELEASE_GID = ORL.ORDER_RELEASE_GID WHERE S.SHIPMENT_GID = '"+ row.shipment_gid +"')";
        var cost_center_list = $.queryService.jdbcTemplate.queryForList(cost_center_sql);
        var cost_center = "";
        if (cost_center_list.size() > 0) {
          cost_center = cost_center_list[0].des;
        }
        //查询erp_id
        var erp_id_in = $.queryService.select("erp_id").eq("code",clearing_company_internal).findAll();
        if (row.accessorial_code_gid__accessorial_code_xid == '内陆运费') {
          row.cost_center = '0';  //成本中心为0
          row.clearing_company_internal = clearing_company_internal;
          clearing_company_erpid = erp_id[0].id;
        }else if (row.accessorial_code_gid__accessorial_code_xid == '其他费用') {
          row.cost_center = '0';
          row.clearing_company_internal = clearing_company_internal;
          clearing_company_erpid = erp_id[0].id;
        }else if (row.accessorial_code_gid__accessorial_code_xid == '海外内陆运费') {
          row.cost_center = cost_center;
          row.clearing_company_internal = "";
          row.clearing_company = clearing_company_internal;
          clearing_company_erpid = erp_id_in.size() > 0 ? erp_id_in[0].id : "";
        }else if (row.accessorial_code_gid__accessorial_code_xid == '其他海外内陆运费') {
          row.cost_center = cost_center;
          row.clearing_company_internal = "";
          row.clearing_company = clearing_company_internal;
          clearing_company_erpid = erp_id_in.size() > 0 ? erp_id_in[0].id : "";
        }else {
          row.cost_center = '0';
          row.clearing_company_internal = clearing_company_internal;
          clearing_company_erpid = erp_id[0].id;
        }
      }else {
        clearing_company_erpid = erp_id[0].id;
      }
    }else {
      if (shipments[0].inco_term_gid=='FOB' && shipments[0].attribute_number5 == 1) {
        throw 'FOB陆运费用录入，结算公司不能为空'
      }
    }

    var responseMessage = _costSave($,row.shipment_cost_seqno,row.shipment_gid,'C',row.accessorial_code_gid,row.cost,row.cost_gid,row.tracking_number,row.clearing_company,clearing_company_erpid,row.clearing_company_internal,row.cost_center,row.is_abnormal_fee_label)

  response.message = responseMessage

}
actions.c_cost_save.namespace = 'shipment_costQuery'
actions.c_cost_save.action = 'c_cost_save'

function logmsg(msg) {
	common.getLogger("********shipment_costQuery********").info(msg);
}

//批量添加费用--打开panel
actions.addCostOpen = function($, namespace, request, response) {
  var rows = request.body.selectedRows;
  logmsg("=========rows========" + rows);
  for (var i = 1; i < rows.length; i++) {
    if (rows[i].attribute_number4 != rows[0].attribute_number4) {
      throw '请选择相同类型的运单'
    }
    if (rows[i].t_actual_cost_currency_gid != rows[0].t_actual_cost_currency_gid) {
      throw '请选择相同费用币种的运单'
    }
  }
  var cost_gid = rows[0].t_actual_cost_currency_gid;
  var map = common.hashMap();
  map.put("cost_type","A");
  map.put("accessorial_code_gid__accessorial_code_xid","");
  map.put("cost","");
  map.put("cost_gid",cost_gid);
  map.put("tracking_number","");
	response.setCode('dataset')
	response.appendCode('raw_event')
	response.appendData({
		'name': 'addCostOpen',
		'value': map
	})
  logmsg("=========map========" + map);
	response.appendData(common.arrayList({
		'rawEventName': 'addCostOpen.showDialog',
		'rawEventData': 'data'
	}))
}

actions.a_cost_search_save = function($, namespace, request, response) {
    var actionData = request.body
    var rows = actionData.selectedRows
    var aux = actionData.aux;
    logmsg("=========rows========" + common.toJson(rows));
    logmsg("=========aux========" + aux);

    // var clearing_company_erpid = '';
    // for (var i = 0; i < rows.length; i++) {
    //   if (rows[i].inco_term_gid=='FOB' && rows[i].attribute_number5 == 1) {
    //     throw 'FOB陆运业务运单['+ rows[i].shipment_xid +']仅能通过费用导入新增费用，或在编辑界面新增费用'
    //   }
    // }
    // if (!_isNullOrEmpty(aux.clearing_company)){
    //   var erp_id = $.queryService.select("erp_id").eq("code",aux.clearing_company).findAll();
    //   clearing_company_erpid = erp_id[0].id
    // }
    //
    if (aux.cost_gid != rows[0].t_actual_cost_currency_gid) {
      if (rows[0].inco_term_gid != 'FOB') {
        throw '选择的费用币种和勾选数据的费用币种不一致'
      }
    }
    //
    // var responseMessage = ""
    // for (var i = 0; i < rows.length; i++) {
    //   var row = rows[i];
    //   responseMessage = responseMessage + row.shipment_gid + ':' + _costSave($,row.shipment_cost_seqno,row.shipment_gid,aux.cost_type,aux.accessorial_code_gid,aux.cost,aux.cost_gid,aux.tracking_number,aux.clearing_company,clearing_company_erpid,aux.clearing_company_internal,aux.cost_center) + ';'
    // }
    // if (responseMessage.length <= 0) {
    //   responseMessage = '添加成功'
    // }
    // response.message = responseMessage

    //2022-08-05 gaoyang 允许FOB陆运可录入费用
    var fob_land_list = common.arrayList();
    var other_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].inco_term_gid=='FOB' && rows[i].attribute_number5 == 1) {
        fob_land_list.add(rows[i])
      }else {
        other_list.add(rows[i])
      }
    }
    if (_isNullOrEmpty(aux.clearing_company) && fob_land_list.size() > 0) {
      throw 'FOB陆运费用录入，结算公司不能为空'
    }

    var clearing_company_erpid = "";
    if (!_isNullOrEmpty(aux.clearing_company)) {
      var erp_id = $.queryService.select("erp_id").eq("code",aux.clearing_company).findAll();
      clearing_company_erpid = erp_id[0].id;
    }
    //非FOB陆运业务费用录入
    var responseMessage_other = "";
    if (other_list.size() > 0) {
      for (var j = 0; j < other_list.length; j++) {
        var row = other_list[j];
        responseMessage_other = responseMessage + row.shipment_gid + ':' + _costSave($,row.shipment_cost_seqno,row.shipment_gid,aux.cost_type,aux.accessorial_code_gid,aux.cost,aux.cost_gid,aux.tracking_number,aux.clearing_company,clearing_company_erpid,aux.clearing_company_internal,aux.cost_center,aux.is_abnormal_fee) + ';'
      }
    }

    //FOB陆运业务费用导入
    var responseMessage_fob_land = "";
    if (fob_land_list.size() > 0) {
      var clearing_company_internal_map = common.hashMap();
      for (var j = 0; j < fob_land_list.length; j++) {
        var row = fob_land_list[j];
        var dest_location_xid = row.dest_location_gid.replace('TRINA.','');

        //查询内部结算公司
        var clearing_company_internal = "";
        if (!clearing_company_internal_map[dest_location_xid]) {
          var clearing_company_internal_sql = "select MAX(t.DES) as des from TRI_BASEMODEL t where t.QUERY_TYPE = 'DEST_LOC_TO_CLEARING_COMPANY_INTERNAL' and t.SOU1 = '"+ dest_location_xid +"'";
          var clearing_company_internal_list = $.queryService.jdbcTemplate.queryForList(clearing_company_internal_sql);
          if (clearing_company_internal_list.size() > 0) {
            clearing_company_internal_map[dest_location_xid] = clearing_company_internal_list[0].des
          }
        }
        clearing_company_internal = clearing_company_internal_map[dest_location_xid];

        //根据费用类型判断是否需要查询成本中心
        var fob_cost_center = ""; //成本中心为0
        var fob_clearing_company_internal = "";
        var fob_clearing_company_erpid = "";
        var fob_clearing_company = "";
        if (aux.accessorial_code_gid__accessorial_code_xid == '海外内陆运费' || aux.accessorial_code_gid__accessorial_code_xid == '其他海外内陆运费') {
          //查询成本中心
          var cost_center_sql = "SELECT NVL(MAX(T.DES),'N') as des FROM TRI_BASEMODEL T WHERE T.QUERY_TYPE = 'CLEARING_COMPANY_INTERNAL_PKG_ITEM_XID_TO_COST_CENTER' AND T.SOU1 = '"+ clearing_company_internal +"' AND T.SOU2 = (SELECT NVL(GLOG_UTIL.remove_domain(MAX(ORL.PACKAGED_ITEM_GID)),'DEFAULT') FROM SHIPMENT S JOIN ORDER_MOVEMENT OM ON S.SHIPMENT_GID = OM.SHIPMENT_GID JOIN TRI_OR_PACKAGED_ITEM ORL ON OM.ORDER_RELEASE_GID = ORL.ORDER_RELEASE_GID WHERE S.SHIPMENT_GID = '"+ row.shipment_gid +"')";
          var cost_center_list = $.queryService.jdbcTemplate.queryForList(cost_center_sql);
          if (cost_center_list.size() > 0) {
            fob_cost_center = cost_center_list[0].des;
          }
          //查询erp_id
          var erp_id_in = $.queryService.select("erp_id").eq("code",clearing_company_internal).findAll();
          fob_clearing_company_erpid = erp_id_in.size() > 0 ? erp_id_in[0].id : "";
          fob_clearing_company_internal = "";
          fob_clearing_company = clearing_company_internal;
        }else {
          fob_cost_center = '0';  //成本中心为0
          fob_clearing_company_internal = clearing_company_internal;
          fob_clearing_company_erpid = clearing_company_erpid;
          fob_clearing_company = aux.clearing_company;
        }

        responseMessage_fob_land = responseMessage + row.shipment_gid + ':' + _costSave($,row.shipment_cost_seqno,row.shipment_gid,aux.cost_type,aux.accessorial_code_gid,aux.cost,aux.cost_gid,aux.tracking_number,fob_clearing_company,fob_clearing_company_erpid,fob_clearing_company_internal,fob_cost_center,aux.is_abnormal_fee) + ';'
      }
    }

    var responseMessage = "";
    if (responseMessage_other.length <= 0 && responseMessage_fob_land.length <= 0) {
      responseMessage = '添加成功'
    }else {
      responseMessage = responseMessage_other.length > 0 ? (responseMessage_other + (responseMessage_fob_land.length > 0 ? (";"+responseMessage_fob_land) : responseMessage_fob_land)) : responseMessage_fob_land;
    }
    response.message = responseMessage
}

actions.c_cost_search_save = function($, namespace, request, response) {
    var actionData = request.body
    var rows = actionData.selectedRows
    var aux = actionData.aux;
    logmsg("=========rows========" + rows);
    logmsg("=========aux========" + aux);

    // var clearing_company_erpid = '';
    // for (var i = 0; i < rows.length; i++) {
    //   if (rows[i].inco_term_gid=='FOB' && rows[i].attribute_number5 == 1) {
    //     throw 'FOB陆运业务运单['+ rows[i].shipment_xid +']仅能通过费用导入新增费用，或在编辑界面新增费用'
    //   }
    // }
    // if (!_isNullOrEmpty(aux.clearing_company)) {
    //   var erp_id = $.queryService.select("erp_id").eq("code",aux.clearing_company).findAll();
    //   clearing_company_erpid = erp_id[0].id
    // }
    //
    if (aux.cost_gid != rows[0].t_actual_cost_currency_gid) {
      if (rows[0].inco_term_gid != 'FOB') {
        throw '选择的费用币种和勾选数据的费用币种不一致'
      }
    }
    //
    // var responseMessage = ""
    // for (var i = 0; i < rows.length; i++) {
    //   var row = rows[i];
    //   responseMessage = responseMessage + row.shipment_gid + ':' + _costSave($,row.shipment_cost_seqno,row.shipment_gid,'C',aux.accessorial_code_gid,aux.cost,aux.cost_gid,aux.tracking_number,aux.clearing_company,clearing_company_erpid,aux.clearing_company_internal,aux.cost_center) + ';'
    // }
    // if (responseMessage.length <= 0) {
    //   responseMessage = '添加成功'
    // }
    // response.message = responseMessage

    //2022-08-05 gaoyang 允许FOB陆运可录入费用
    var fob_land_list = common.arrayList();
    var other_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].inco_term_gid=='FOB' && rows[i].attribute_number5 == 1) {
        fob_land_list.add(rows[i])
      }else {
        other_list.add(rows[i])
      }
    }
    if (_isNullOrEmpty(aux.clearing_company) && fob_land_list.size() > 0) {
      throw 'FOB陆运费用录入，结算公司不能为空'
    }

    var clearing_company_erpid = "";
    if (!_isNullOrEmpty(aux.clearing_company)) {
      var erp_id = $.queryService.select("erp_id").eq("code",aux.clearing_company).findAll();
      clearing_company_erpid = erp_id[0].id;
    }
    //非FOB陆运业务费用录入
    var responseMessage_other = "";
    if (other_list.size() > 0) {
      for (var j = 0; j < other_list.length; j++) {
        var row = other_list[j];
        responseMessage_other = responseMessage + row.shipment_gid + ':' + _costSave($,row.shipment_cost_seqno,row.shipment_gid,'C',aux.accessorial_code_gid,aux.cost,aux.cost_gid,aux.tracking_number,aux.clearing_company,clearing_company_erpid,aux.clearing_company_internal,aux.cost_center,aux.is_abnormal_fee) + ';'
      }
    }

    //FOB陆运业务费用导入
    var responseMessage_fob_land = "";
    if (fob_land_list.size() > 0) {
      var clearing_company_internal_map = common.hashMap();
      for (var j = 0; j < fob_land_list.length; j++) {
        var row = fob_land_list[j];
        var dest_location_xid = row.dest_location_gid.replace('TRINA.','');

        //查询内部结算公司
        var clearing_company_internal = "";
        if (!clearing_company_internal_map[dest_location_xid]) {
          var clearing_company_internal_sql = "select MAX(t.DES) as des from TRI_BASEMODEL t where t.QUERY_TYPE = 'DEST_LOC_TO_CLEARING_COMPANY_INTERNAL' and t.SOU1 = '"+ dest_location_xid +"'";
          var clearing_company_internal_list = $.queryService.jdbcTemplate.queryForList(clearing_company_internal_sql);
          if (clearing_company_internal_list.size() > 0) {
            clearing_company_internal_map[dest_location_xid] = clearing_company_internal_list[0].des
          }
        }
        clearing_company_internal = clearing_company_internal_map[dest_location_xid];

        //根据费用类型判断是否需要查询成本中心
        var fob_cost_center = ""; //成本中心为0
        var fob_clearing_company_internal = "";
        var fob_clearing_company_erpid = "";
        var fob_clearing_company = "";
        if (aux.accessorial_code_gid__accessorial_code_xid == '海外内陆运费' || aux.accessorial_code_gid__accessorial_code_xid == '其他海外内陆运费') {
          //查询成本中心
          var cost_center_sql = "SELECT NVL(MAX(T.DES),'N') as des FROM TRI_BASEMODEL T WHERE T.QUERY_TYPE = 'CLEARING_COMPANY_INTERNAL_PKG_ITEM_XID_TO_COST_CENTER' AND T.SOU1 = '"+ clearing_company_internal +"' AND T.SOU2 = (SELECT NVL(GLOG_UTIL.remove_domain(MAX(ORL.PACKAGED_ITEM_GID)),'DEFAULT') FROM SHIPMENT S JOIN ORDER_MOVEMENT OM ON S.SHIPMENT_GID = OM.SHIPMENT_GID JOIN TRI_OR_PACKAGED_ITEM ORL ON OM.ORDER_RELEASE_GID = ORL.ORDER_RELEASE_GID WHERE S.SHIPMENT_GID = '"+ row.shipment_gid +"')";
          var cost_center_list = $.queryService.jdbcTemplate.queryForList(cost_center_sql);
          if (cost_center_list.size() > 0) {
            fob_cost_center = cost_center_list[0].des;
          }
          //查询erp_id
          var erp_id_in = $.queryService.select("erp_id").eq("code",clearing_company_internal).findAll();
          fob_clearing_company_erpid = erp_id_in.size() > 0 ? erp_id_in[0].id : "";
          fob_clearing_company_internal = "";
          fob_clearing_company = clearing_company_internal;
        }else {
          fob_cost_center = '0';  //成本中心为0
          fob_clearing_company_internal = clearing_company_internal;
          fob_clearing_company_erpid = clearing_company_erpid;
          fob_clearing_company = aux.clearing_company;
        }

        responseMessage_fob_land = responseMessage + row.shipment_gid + ':' + _costSave($,row.shipment_cost_seqno,row.shipment_gid,'C',aux.accessorial_code_gid,aux.cost,aux.cost_gid,aux.tracking_number,fob_clearing_company,fob_clearing_company_erpid,fob_clearing_company_internal,fob_cost_center,aux.is_abnormal_fee) + ';'
      }
    }

    var responseMessage = "";
    if (responseMessage_other.length <= 0 && responseMessage_fob_land.length <= 0) {
      responseMessage = '添加成功'
    }else {
      responseMessage = responseMessage_other.length > 0 ? (responseMessage_other + (responseMessage_fob_land.length > 0 ? (";"+responseMessage_fob_land) : responseMessage_fob_land)) : responseMessage_fob_land;
    }
    response.message = responseMessage
}

actions.c_cost_image_save = function($, namespace, request, response) {
    var queryName = namespace;
    var actionData = request.body
    var query = $.query(queryName);
    var rows = actionData.selectedRows
    var queryService = $.queryService
    var row = rows[0]
    logmsg("======row======" + row)

    var shipment_cost_image = $.queryService.select("shipment_cost_image").eq("shipment_cost_seqno",row.shipment_cost_seqno).eq("id",row.shipment_cost_seqno).findAll();
    logmsg("======shipment_cost_image======" + shipment_cost_image)
    if (shipment_cost_image.size() > 0) {
      var image_map = shipment_cost_image[0];
      image_map.file = row.image__file;
      $.queryService.update("shipment_cost_image",image_map);
    }else {
      var image_map = common.hashMap();
      image_map.put("id",row.shipment_cost_seqno);
      image_map.put("shipment_cost_seqno",row.shipment_cost_seqno);
      image_map.put("file",row.image__file);
      $.queryService.insert("shipment_cost_image",image_map);
    }

  // response.message = '图片保存成功'
}
actions.c_cost_image_save.namespace = 'shipment_costQuery'
actions.c_cost_image_save.action = 'c_cost_image_save'
