function logmsg(msg) {
    common.getLogger("**********abnormal_event.js**********").info(msg);
}
/**
* 异常管理--》处理按钮
* 描述: 1、仅可在承运商、物流阶段可操作; 2、勾选单条异常,点击按钮,录入一次异常处理记录,3、点击确认后,关闭弹窗,提交填写的信息至数据库；
* @param $
* @auth hss 20241024
*/
actions.abnormal_event_handle = function($, namespace, request, response) {
    logger.info("===================开始执行异常处理========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;//获取弹出框数据
    var correctionList = common.arrayList();
    //===循环增加处理记录====
    rows.forEach(function(row){
        //如果状态等于处理驳回
        if(row.status=="ProcessingReject"){
             $.queryService.createUpdate("tm_abnormal_event").set("status","Submitted").set("processing_stage","TRINA.LOG_AUDIT").eq("id", row.id).update();
        }
        var map=common.hashMap();
        //处理时间为空，则为当前时间
        if(aux.time==null || aux.time==''){
            map.put("processing_time",$.now());
        }else{
            map.put("processing_time",aux.time)
        }
        map.put("processing_location",aux.location);//处理地点
        map.put("processing_person",aux.person);//处理人
        map.put("handling_measures",aux.measures);//处理措施
        map.put("files",aux.files);//文件
        map.put("abnormal_event_id",row.id);//主键关联
        correctionList.add(map);
    });
    //批量插入
    if(correctionList.size()>0){
        $.queryService.batchInsert("tm_abnormal_event_correction", correctionList);
    }
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")
  }


/**
* 异常管理--》提交按钮(承运商使用)
* 描述: 1、仅可在新建、三个驳回状态阶段操作;
            1.1、新建时承运商操作，异常状态更新为[已提交]，处理阶段更新为[物流];
            1.3、驳回时操作，若处理阶段更新为[物流]，则状态更新为[已提交]；若处理阶段为非物流，则状态更新为[处理中];
        2、仅可异常发起人操作;
        3、若操作时异常状态为驳回,则处理阶段的值需要更正为驳回人所在阶段；
        4、物流审批人则是订单或运单创建人
* @param $
* @auth hss 20241024
*/
actions.abnormal_event_carrier_submit = function($, namespace, request, response) {
    logger.info("===================开始执行提交按钮========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var userName = $.userName;//当前登录用户
    logger.info("=====选择的条数为======"+common.toJson(rows))
    //===循环处理提交记录====
    var abnormal_record_list=common.arrayList()
    var processing_stage=rows[0].processing_stage
    rows.forEach(function(row){
        var map=common.hashMap();
        if(row.processing_stage!=processing_stage){
            throw row.code+'处理阶段'+row.processing_stage_label+'不一致,不能全选处理'
        }
        //判断当前用户是否与创建用户一致
        if(row.insert_user!=userName){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_event_carrier_submit.carrier_submit")
        }

        //===新建时承运商操作或者物流驳回，异常状态更新为[已提交]，处理阶段更新为[物流];
        if((row.processing_stage=="TRINA.SER_AUDIT" && row.status=="New") || row.status=="LogisticsReject"){
            map.put("status","Submitted");//异常状态-已提交
            map.put("processing_stage","TRINA.LOG_AUDIT");//处理阶段
        }

        if(row.status=="CustomsReject"){
            //单证/关务驳回
            map.put("status","Processing");//异常状态-处理中
            map.put("processing_stage","TRINA.CUSTOMOS_AUDIT");//处理阶段
        }

        if(row.status=="PurchaseReject"){
            //采购驳回
            map.put("status","Processing");//异常状态-处理中
            map.put("processing_stage","TRINA.PUR_AUDIT");//处理阶段
        }
         //获取运单、订单用户信息；查询用户
         logger.info("=====row.original_insert_user======"+row.original_insert_user)
         var approverName = row.original_insert_user;
         var userDate = $.queryService.select("user").eq("user_gid", approverName).find();
         if(userDate!=null && (row.logistics_approver_name==null || row.logistics_approver_name=="")){
             map.put("logistics_approver_user_name",approverName);//物流审批人--运单创建人
             map.put("logistics_approver_name",userDate.common_name);//物流审批人姓名
         }
        map.put("serv_approver_user_name",$.queryService.select("user").eq("user_gid",  $.userName).find().common_name);//承运商审批人
        map.put("serv_approver_time",common.now());//承运商审批时间
        if(map.size !== 0){
            $.queryService.createUpdate("tm_abnormal_event").set(map).eq("id", row.id).update();
        }
        var abnormal_record_map=common.hashMap()
        abnormal_record_map.put("abnormal_event_id",row.id)
        abnormal_record_map.put("abnormal_code",row.code)
        abnormal_record_map.put("status","TRINA.SH_SERV_APPROVED")
        abnormal_record_map.put("stage1","TRINA.SER_AUDIT")
        abnormal_record_map.put("stage2",map.get("processing_stage"))
        abnormal_record_map.put("audit_user",$.userName)
        abnormal_record_map.put("audit_date",common.now())
        abnormal_record_map.put("execute_bu",row.execute_bu)
        abnormal_record_map.put("shipment_no",row.shipment_no)
        abnormal_record_map.put("order_base_no",row.order_base_no)
        abnormal_record_map.put("bl_no",row.bl_no)
        abnormal_record_list.add(abnormal_record_map)
    });
    if(abnormal_record_list.size()>0){
        $.queryService.batchInsert("tm_abnormal_log",abnormal_record_list);
    }
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")
}

/**
* 异常管理--》物流审批（仅仅只有审批操作）
* 描述: 1、仅可在状态为已提交、处理阶段为物流、操作用户为物流角色操作;
        2、多选异常,点击按钮;弹窗操作;
        3、弹窗字段为: 是否通过、审批意见(是否通过为否时，必填)、单证/关务审批人(下一阶段为单证关务时必填)、采购审批人(下一阶段为采购时必填)；
* @param $
* @auth hss 20241025
*/
actions.abnormal_event_logistics_approve = function($, namespace, request, response) {
    logger.info("===================开始执行物流审批=======================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;//获取弹出框数据
    var userName = $.userName;//当前登录用户
    var abnormal_record_list=common.arrayList()
    var processing_stage=rows[0].processing_stage
    rows.forEach(function(row){
        var customsMap = common.hashMap();
        if(row.processing_stage!=processing_stage){
            throw row.code+'处理阶段'+row.processing_stage_label+'不一致,不能全选处理'
        }
        //判断审批人是否和指定的一致
        if(row.logistics_approver_user_name!=userName){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.approve_consistent")
        }
        logger.info("=====row.shipment======"+aux.pass)
       if(aux.pass=="Reject"){
             customsMap.put("status","LogisticsReject");//状态-物流驳回
             customsMap.put("processing_stage","TRINA.SER_AUDIT");//处理阶段-承运商

        }else if(aux.pass=="Correction"){
             customsMap.put("status","ProcessingReject");//状态-处理中
             customsMap.put("processing_stage","TRINA.SER_AUDIT");//处理阶段-承运商

        }else if(aux.pass=="Pass"){//如果物流认同异常，并认同整改意见，则表示全部通过
            //查询是否有费用信息,如果不存在费用则直接关闭、处理阶段变成已完成
            var dates = $.queryService.select("tm_abnormal_event_cost").eq("abnormal_event_id", row.id).findAll();
            if(dates.size()==0){
                customsMap.put("status","Closed");
                customsMap.put("processing_stage","TRINA.SH_FIN_APPROVED");
            }else{
             //在系统参数管理表中，查询单证/关无费用是否存在。
               var totleBill=0;
                dates.forEach(function(bill){
                    var billCount = $.queryService.select("md_base_data").eq("query_type", "expense_details").eq("des",bill.rate_item)
                                           .eq("execute_bu",row.execute_bu).count();
                    totleBill =totleBill+billCount;
                });
                //存在费用则，状态变成处理中，阶段是否看费用是否包含单证/关务费用，
                if(totleBill>0){
                    /*if(common.isNullOrEmpty(aux.approveruser)){
                        throw "该异常包含单证/关务费用,请选择单证/关务审批人"
                    }*/
                    customsMap.put("status","Processing");
                    customsMap.put("processing_stage","TRINA.CUSTOMOS_AUDIT");
                    customsMap.put("customs_approver_user_name",aux.approveruser_gid);//单证、关务用户
                    customsMap.put("customs_approver_name",aux.approveruser);//单证、关务姓名
                }else{
                    /*if(common.isNullOrEmpty(aux.purchaseuser)){
                        throw "该异常存在费用,请选择采购审批人"
                    }*/
                    customsMap.put("status","Processing");
                    customsMap.put("processing_stage","TRINA.PUR_AUDIT");
                    customsMap.put("purchase_approver_user_name",aux.purchaseuser_gid);//采购用户
                    customsMap.put("purchase_approver_name",aux.purchaseuser);//采购姓名
                }
           }
        }

        customsMap.put("logistics_approver_time",$.now());//物流审批时间
        customsMap.put("logistics_approver_opinion",aux.opinion);//物流审批意见
      $.queryService.createUpdate("tm_abnormal_event").set(customsMap).eq("id", row.id).update();
        var abnormal_record_map=common.hashMap()
        abnormal_record_map.put("abnormal_event_id",row.id)
        abnormal_record_map.put("abnormal_code",row.code)
        abnormal_record_map.put("status",aux.pass=="Pass"?"TRINA.SH_LOG_APPROVED":"TRINA.SH_LOG_REJECT")
        abnormal_record_map.put("stage1","TRINA.LOG_AUDIT")
        abnormal_record_map.put("stage2",customsMap.get("processing_stage"))
        abnormal_record_map.put("audit_user",$.userName)
        abnormal_record_map.put("audit_date",common.now())
        abnormal_record_map.put("execute_bu",row.execute_bu)
        abnormal_record_map.put("remark",aux.opinion)
        abnormal_record_map.put("shipment_no",row.shipment_no)
        abnormal_record_map.put("order_base_no",row.order_base_no)
        abnormal_record_map.put("bl_no",row.bl_no)
        abnormal_record_list.add(abnormal_record_map)
    });
    if(abnormal_record_list.size()>0){
        $.queryService.batchInsert("tm_abnormal_log",abnormal_record_list);
    }
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")

}

/**
* 异常管理--》物流提交按钮（物流商使用，包含自动审批）
* 描述: 1、仅可在新建、三个驳回状态阶段操作;
            1.2、新建时物流操作，根据是否有费用审批，将状态更新为[处理中]或[已关闭]，处理阶段更新为[单证/关务]或[采购]或[处理完成];
            1.3、驳回时操作，若处理阶段更新为[物流]，则状态更新为[已提交]；若处理阶段为非物流，则状态更新为[处理中];
        2、仅可异常发起人操作;
        3、若操作时异常状态为驳回,则处理阶段的值需要更正为驳回人所在阶段；
* @param $
* @auth hss 20241024
*/
actions.abnormal_event_logistics_submit = function($, namespace, request, response) {
    logger.info("===================开始执行物流商提交按钮========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;//获取弹出框数据
    //===循环处理提交记录====
    var abnormal_record_list=common.arrayList()
    var processing_stage=rows[0].processing_stage
    rows.forEach(function(row){
        var userName = $.userName;//当前登录用户
        var map = common.hashMap();
        if(row.processing_stage!=processing_stage){
            throw row.code+'处理阶段'+row.processing_stage_label+'不一致,不能全选处理'
        }
        //判断当前用户是否与创建用户一致
        if(row.insert_user!=userName){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_event_carrier_submit.carrier_submit")
        }
        //获取运单、订单用户信息；查询用户
        logger.info("=====row.original_insert_user======"+row.original_insert_user)
        var approverName = row.original_insert_user;
        var userDate = $.queryService.select("user").eq("user_gid", approverName).find();
        if((row.logistics_approver_name=="" || row.logistics_approver_name==null) && userDate!=null){
             map.put("logistics_approver_user_name",approverName);//物流审批人--运单创建人
             map.put("logistics_approver_name",userDate.common_name);//物流审批人姓名
        }

        if(row.status=="New"){
            //===新建时物流操作，根据是否有费用审批 将状态更新为[处理中]或[已关闭];
             if(row.processing_stage=="TRINA.LOG_AUDIT"){
                 //查询是否有费用信息,如果不存在费用则直接关闭、处理阶段变成已完成
                var dates = $.queryService.select("tm_abnormal_event_cost").eq("abnormal_event_id", row.id).findAll();
                if(dates.size()==0){
                    customsMap.put("status","Closed");
                    customsMap.put("processing_stage","TRINA.SH_FIN_APPROVED");
                }else{
                    //在系统参数管理表中，查询单证/关无费用是否存在。
                    var totleBill=0;
                    dates.forEach(function(bill){
                        var billCount = $.queryService.select("md_base_data").eq("query_type", "expense_details").eq("des",bill.rate_item)
                                                .eq("execute_bu",row.execute_bu).count();
                        totleBill =totleBill+billCount;
                    });
                    logger.info("totleBill==="+totleBill)

                    //存在费用则，状态变成处理中，阶段是否看费用是否包含单证/关务费用，
                    if(totleBill>0){
                        map.put("status","Processing");
                        map.put("processing_stage","TRINA.CUSTOMOS_AUDIT");
                        map.put("customs_approver_user_name",aux.approveruser_gid);//单证、关务用户
                        map.put("customs_approver_name",aux.approveruser);//单证、关务姓名
                    }else{
                        map.put("status","Processing");
                        map.put("processing_stage","TRINA.PUR_AUDIT");
                        map.put("purchase_approver_user_name",aux.purchaseuser_gid);//采购用户
                        map.put("purchase_approver_name",aux.purchaseuser);//采购姓名
                    }
                }
            }
        }else{
            //非新建，驳回操作时候。
            if(row.status=="CustomsReject"){
                //单证/关务驳回
                map.put("status","Processing");//异常状态-处理中
                map.put("processing_stage","TRINA.CUSTOMOS_AUDIT");//处理阶段
            }

            if(row.status=="PurchaseReject"){
                //采购驳回
                map.put("status","Processing");//异常状态-处理中
                map.put("processing_stage","TRINA.PUR_AUDIT");//处理阶段
            }
        }

        map.put("logistics_approver_time",$.now());//物流审批时间
        //map.put("logistics_approver_opinion",aux.opinion);//物流审批意见
        $.queryService.createUpdate("tm_abnormal_event").set(map).eq("id", row.id).update();
        var abnormal_record_map=common.hashMap()
        abnormal_record_map.put("abnormal_event_id",row.id)
        abnormal_record_map.put("abnormal_code",row.code)
        abnormal_record_map.put("status","TRINA.SH_LOG_APPROVED")
        abnormal_record_map.put("stage1","TRINA.LOG_AUDIT")
        abnormal_record_map.put("stage2",map.get("processing_stage"))
        abnormal_record_map.put("audit_user",$.userName)
        abnormal_record_map.put("audit_date",common.now())
        abnormal_record_map.put("execute_bu",row.execute_bu)
        abnormal_record_map.put("remark",aux.opinion)
        abnormal_record_map.put("shipment_no",row.shipment_no)
        abnormal_record_map.put("order_base_no",row.order_base_no)
        abnormal_record_map.put("bl_no",row.bl_no)
        abnormal_record_list.add(abnormal_record_map)
    });
    if(abnormal_record_list.size()>0){
        $.queryService.batchInsert("tm_abnormal_log",abnormal_record_list);
    }
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")
}


/**
* 异常管理--》单证/关务审批
* 描述: 1、仅可在状态为处理中、处理阶段为单证/关务、操作用户为单证/关务角色操作；
        2、操作见[物流审批];
        3、驳回时, 处理阶段统一为[承运商];
* @param $
* @auth hss 20241025
*/
actions.abnormal_event_customs_approver = function($, namespace, request, response) {
    logger.info("===================开始执行单证/关务审批按钮========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;//获取弹出框数据
    var userName = $.userName;//当前登录用户
    //===循环处理提交记录====
    var abnormal_record_list=common.arrayList()
    var processing_stage=rows[0].processing_stage
    rows.forEach(function(row){
        var map = common.hashMap();
         //判断审批人是否和指定的一致
        /*if(row.customs_approver_user_name!=userName){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.approve_consistent")
        }*/
        if(row.processing_stage!=processing_stage){
            throw row.code+'处理阶段'+row.processing_stage_label+'不一致,不能全选处理'
        }
        //查询用户信息，根据角色信息判断走那个流程
        var userDatas = $.queryService.select("tm_user_all_role_query").eq("user_gid", userName).findAll();
        var count=0
        userDatas.forEach(function (userData){
            if(userData.default_role_gid!='DEFAULT.ESBU_DOCUMENTS_CUSTOMS_AFFAIRS' && userData.grt__role_gid!='DEFAULT.ESBU_DOCUMENTS_CUSTOMS_AFFAIRS' &&
                userData.default_role_gid!='DEFAULT.TBU_DOCUMENTS_CUSTOMS_AFFAIRS' && userData.grt__role_gid!='DEFAULT.TBU_DOCUMENTS_CUSTOMS_AFFAIRS' &&
                userData.default_role_gid!='DEFAULT.DOCUMENTS_CUSTOMS_AFFAIRS' && userData.grt__role_gid!='DEFAULT.DOCUMENTS_CUSTOMS_AFFAIRS' &&
                userData.default_role_gid!='DEFAULT.CMBU_DOCUMENTS_CUSTOMS_AFFAIRS' && userData.grt__role_gid!='DEFAULT.CMBU_DOCUMENTS_CUSTOMS_AFFAIRS'
            ){
                count++
            }
        })
        if(count==userDatas.size()){
            throw '当前用户不是单证/关务角色,无法审批'
        }
        if(aux.pass=="Pass"){//审批通过
            map.put("status","Processing");//异常状态-处理中
            map.put("processing_stage","TRINA.PUR_AUDIT");//处理阶段-采购

        }else{
            //驳回操作
            map.put("processing_stage","TRINA.SER_AUDIT");
            map.put("status","CustomsReject");//异常状态-关务驳回
        }
         map.put("customs_approver_time",$.now());//关务审批时间
         map.put("customs_approver_name",userDatas[0].common_name);//关务审批人
         map.put("customs_approver_opinion",aux.opinion);//关务审批意见
        //更新操作信息
        if(row.purchase_approver_name==null ||  row.purchase_approver_name==""){
            map.put("purchase_approver_user_name",aux.purchaseuser_gid);//采购审批人--当前操作用户
            map.put("purchase_approver_name",aux.purchaseuser);//采购审批人姓名
        }
        $.queryService.createUpdate("tm_abnormal_event").set(map).eq("id", row.id).update();
        var abnormal_record_map=common.hashMap()
        abnormal_record_map.put("abnormal_event_id",row.id)
        abnormal_record_map.put("abnormal_code",row.code)
        abnormal_record_map.put("status",aux.pass=="Pass"?"TRINA.SH_CUSTOMOS_APPROVED":"TRINA.SH_CUSTOMOS_REJECT")
        abnormal_record_map.put("stage1","TRINA.CUSTOMOS_AUDIT")
        abnormal_record_map.put("stage2",map.get("processing_stage"))
        abnormal_record_map.put("audit_user",$.userName)
        abnormal_record_map.put("audit_date",common.now())
        abnormal_record_map.put("execute_bu",row.execute_bu)
        abnormal_record_map.put("remark",aux.opinion)
        abnormal_record_map.put("shipment_no",row.shipment_no)
        abnormal_record_map.put("order_base_no",row.order_base_no)
        abnormal_record_map.put("bl_no",row.bl_no)
        abnormal_record_list.add(abnormal_record_map)
    });
    if(abnormal_record_list.size()>0){
        $.queryService.batchInsert("tm_abnormal_log",abnormal_record_list);
    }
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")
}




/**
* 异常管理--》采购审批
* 描述: 1、仅可在状态为处理中、处理阶段为采购、操作用户为采购角色操作;
        2、操作见[物流审批];
        3、驳回时, 处理阶段统一为[承运商];
* @param $
* @auth hss 20241025
*/
actions.abnormal_event_purchase_approver = function($, namespace, request, response) {
    logger.info("===================开始执行》采购审批按钮========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;//获取弹出框数据
    var userName = $.userName;//当前登录用户
    //===循环处理提交记录====
    var abnormal_event_id_list=common.arrayList()
    var execute_bu=rows[0].execute_bu
    var abnormal_record_list=common.arrayList()
    var processing_stage=rows[0].processing_stage
    rows.forEach(function(row){
        var map = common.hashMap();
        //更改为只要是采购角色都可以审批
        if(row.processing_stage!=processing_stage){
            throw row.code+'处理阶段'+row.processing_stage_label+'不一致,不能全选处理'
        }
        var count=$.queryService.select("tm_abnormal_event_query").eq("id",row.id).ne("processing_stage",'TRINA.PUR_AUDIT').count()
        if(count>=1){
            throw '勾选的数据已被更新,请刷新页面重新操作'
        }
        abnormal_event_id_list.add(row.id)
        //查询用户信息，根据角色信息判断走那个流程
        var userDatas = $.queryService.select("tm_user_all_role_query").eq("user_gid", userName).findAll();
        logmsg("====当前登录用户"+common.toJson(userDatas))
        var count=0
        userDatas.forEach(function (userData){
            if((execute_bu=='CMBU' || execute_bu=='MMBU') &&  userData.default_role_gid!='DEFAULT.CMBU_LOGISTICS_PIAN' && userData.grt__role_gid!='DEFAULT.CMBU_LOGISTICS_PIAN'){
                count++
            }else if(execute_bu=='TBU' && userData.default_role_gid!='DEFAULT.TBU_OVERSEA_SOURCING' && userData.grt__role_gid!='DEFAULT.TBU_OVERSEA_SOURCING' && userData.default_role_gid!='DEFAULT.TBU_INLAND_SOURCING' && userData.grt__role_gid!='DEFAULT.TBU_INLAND_SOURCING'){
                count++
            }
        })
        if(count==userDatas.size()){
            //所有角色都不是采购(交付)角色
            throw '当前用户不是'+execute_bu+'采购(交付)角色,无法审批'
        }

        if(aux.pass=="Pass"){//审批通过
            map.put("status","Closed");//异常状态-关闭
            map.put("processing_stage","TRINA.SH_FIN_APPROVED");//处理阶段-处理完成

        }else{
            //驳回操作
            map.put("processing_stage","TRINA.SER_AUDIT");
            map.put("status","PurchaseReject");//异常状态-采购驳回
        }
        map.put("purchase_approver_time",$.now());//采购审批时间
        map.put("purchase_approver_name",userDatas[0].common_name);//采购审批人
        map.put("purchase_approver_user_name",userName);//采购审批人
        map.put("purchase_approver_opinion",aux.opinion);//采购审批意见
        $.queryService.createUpdate("tm_abnormal_event").set(map).eq("id", row.id).update();
        var abnormal_record_map=common.hashMap()
        abnormal_record_map.put("abnormal_event_id",row.id)
        abnormal_record_map.put("abnormal_code",row.code)
        abnormal_record_map.put("status",aux.pass=="Pass"?"TRINA.SH_PUR_APPROVED":"TRINA.SH_PUR_REJECT")
        abnormal_record_map.put("stage1","TRINA.PUR_AUDIT")
        abnormal_record_map.put("stage2",map.get("processing_stage"))
        abnormal_record_map.put("audit_user",$.userName)
        abnormal_record_map.put("audit_date",common.now())
        abnormal_record_map.put("execute_bu",row.execute_bu)
        abnormal_record_map.put("remark",aux.opinion)
        abnormal_record_map.put("shipment_no",row.shipment_no)
        abnormal_record_map.put("order_base_no",row.order_base_no)
        abnormal_record_map.put("bl_no",row.bl_no)
        abnormal_record_list.add(abnormal_record_map)
    });
    if(aux.pass=="Pass"){
        //审批通过才生成费用
        common.generate_settlement_cost_by_ab_event_cost($,rows)
    }
    if(abnormal_record_list.size()>0){
        $.queryService.batchInsert("tm_abnormal_log",abnormal_record_list);
    }
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")
}
//根据费用异常生成费用明细的方法
common.generate_settlement_cost_by_ab_event_cost=function ($,rows){
    //var ab_cost_event_list=$.queryService.select("tm_abnormal_event_cost_with_query").in("abnormal_event_id",abnormal_event_id_list).findAll()
    logmsg("=====进来的rows"+common.toJson(rows))
    var settlement_cost_list=common.arrayList()
    var hb_settlement_cost_id_list=common.arrayList()
    var not_hb_settlement_cost_id_list=common.arrayList()
    var allBsNoList = common.arrayList();
    var createSettlementBsNoList = common.arrayList();
    var createSettlementBsIdList = common.arrayList();
    var ob_sp_no_map=common.hashMap()
    var ob_st_id_map=common.hashMap()
    var settlementMap = common.hashMap();//用于判断后补费用审批阶段
    rows.forEach(function (row){
        if(!common.isNullOrEmpty(row.order_base_no) && common.isNullOrEmpty(row.shipment_no)){
            var ob_list= $.queryService.select("tm_shipment").eq("is_rate_bs","1").eq("order_base_no",row.order_base_no).findAll("inco_term","shipment_no","shipment_type")
            if(ob_list.size()>0){
              var flag = true;
                ob_list.forEach(function (ob){
                  //增加运输段类型判断
                  if (!common.isNullOrEmpty(row.shipment_type)) {
                    if (row.shipment_type=='3' || row.shipment_type=='5' || row.shipment_type=='6' || row.shipment_type=='7') {
                      if(ob.shipment_type=='3' || ob.shipment_type=='5' || ob.shipment_type=='6' || ob.shipment_type=='7'){
                        row.shipment_no=ob.shipment_no
                        flag = false;
                      }
                    }else {
                      if (row.shipment_type==ob.shipment_type) {
                        row.shipment_no=ob.shipment_no
                        flag = false;
                      }
                    }
                  }
                })
                if (flag) {
                  ob_list.forEach(function (ob){
                      if (!common.isNullOrEmpty(ob.inco_term) && ob.inco_term.indexOf("F")==0) {
                        if(ob.shipment_type=='1' || ob.shipment_type=='2'){
                          row.shipment_no=ob.shipment_no
                        }
                      }else {
                        if(ob.shipment_type=='1' || ob.shipment_type=='3' || ob.shipment_type=='5' || ob.shipment_type=='6' || ob.shipment_type=='7'){
                          row.shipment_no=ob.shipment_no
                        }
                      }
                  })
                }

            }
            //基础订单号对应的运单号
            ob_sp_no_map.put(row.order_base_no+'-'+row.shipment_type,row.shipment_no)
        }
        //使用运单号查询对应结算单
        var settlement_list=$.queryService.select("tm_settlement").eq("shipment_no",row.shipment_no).findAll()
        if(settlement_list.size()>0){
            allBsNoList.add(row.shipment_no);//250919 gaoyang 有结算单的才需要重新核算总费用
            //250917 gaoyang 不再判断处理阶段 有结算单直接进后补
            // if(settlement_list[0].settlement_stage=='TRINA.SER_AUDIT'){
            //     //未提交结算
            //     not_hb_settlement_cost_id_list.add(row.id)
            // }else{
            //     hb_settlement_cost_id_list.add(row.id)
            // }
            hb_settlement_cost_id_list.add(row.id)
            if (settlement_list[0].is_rate_bs == '1') {
              ob_st_id_map.put(row.order_base_no+'-'+row.shipment_type,settlement_list[0].id)
            }
            settlementMap.put(settlement_list[0].shipment_no, settlement_list[0]);
        }else {
          createSettlementBsNoList.add(row.shipment_no);
        }
    })
    //250917 gaoyang 不再判断处理阶段 有结算单直接进后补
    // if(not_hb_settlement_cost_id_list.size()>0){
    //     //直接加到结算单明细上的费用
    //     var ab_cost_event_list=$.queryService.select("tm_abnormal_event_cost_with_head").in("abnormal_event_id",not_hb_settlement_cost_id_list).findAll()
    //     logmsg("=====查询到的明细为"+common.toJson(ab_cost_event_list))
    //     ab_cost_event_list.forEach(function (ab_cost_event){
    //         var not_hb_settlement_cost_map=common.hashMap()
    //         not_hb_settlement_cost_map.put("settlement_id",common.isNullOrEmpty(ab_cost_event.st__id)?ob_st_id_map.get(ab_cost_event.ab__order_base_no+'-'+ab_cost_event.ab__shipment_type):ab_cost_event.st__id)
    //         not_hb_settlement_cost_map.put("shipment_no",common.isNullOrEmpty(ab_cost_event.ab__shipment_no)?ob_sp_no_map.get(ab_cost_event.ab__order_base_no+'-'+ab_cost_event.ab__shipment_type):ab_cost_event.ab__shipment_no)
    //         not_hb_settlement_cost_map.put("execute_bu",ab_cost_event.ab__execute_bu)
    //         not_hb_settlement_cost_map.put("rate_item",ab_cost_event.rate_item)
    //         not_hb_settlement_cost_map.put("cost_classification",ab_cost_event.cost_classification)
    //         not_hb_settlement_cost_map.put("cost",ab_cost_event.money)
    //         not_hb_settlement_cost_map.put("currency",ab_cost_event.currency)
    //         not_hb_settlement_cost_map.put("cost_file",ab_cost_event.files)
    //         not_hb_settlement_cost_map.put("cost_remark",ab_cost_event.remark)
    //         not_hb_settlement_cost_map.put("abnormal_event_cost_id",ab_cost_event.id)
    //         not_hb_settlement_cost_map.put("pricing_method",ab_cost_event.pricing_method)
    //
    //
    //         settlement_cost_list.add(not_hb_settlement_cost_map)
    //     })
    // }
    if(hb_settlement_cost_id_list.size()>0){
        //有候补标记的结算单费用明细
        var ab_cost_event_list=$.queryService.select("tm_abnormal_event_cost_with_head").in("abnormal_event_id",hb_settlement_cost_id_list).findAll()
        logmsg("=====查询到的明细为"+common.toJson(ab_cost_event_list))
        ab_cost_event_list.forEach(function (ab_cost_event){
            var hb_settlement_cost_map=common.hashMap()
            hb_settlement_cost_map.put("settlement_id",common.isNullOrEmpty(ab_cost_event.st__id)?ob_st_id_map.get(ab_cost_event.ab__order_base_no+'-'+ab_cost_event.ab__shipment_type):ab_cost_event.st__id)
            hb_settlement_cost_map.put("shipment_no",common.isNullOrEmpty(ab_cost_event.ab__shipment_no)?ob_sp_no_map.get(ab_cost_event.ab__order_base_no+'-'+ab_cost_event.ab__shipment_type):ab_cost_event.ab__shipment_no)
            hb_settlement_cost_map.put("execute_bu",ab_cost_event.ab__execute_bu)
            hb_settlement_cost_map.put("rate_item",ab_cost_event.rate_item)
            hb_settlement_cost_map.put("cost_classification",ab_cost_event.cost_classification)
            hb_settlement_cost_map.put("cost",ab_cost_event.money)
            hb_settlement_cost_map.put("currency",ab_cost_event.currency)
            hb_settlement_cost_map.put("cost_file",ab_cost_event.files)
            hb_settlement_cost_map.put("cost_remark",ab_cost_event.remark)
            hb_settlement_cost_map.put("is_hb","1")
            hb_settlement_cost_map.put("audit_status","TRINA.SH_FIN_NEW")
            hb_settlement_cost_map.put("settlement_stage","TRINA.FIN_AUDIT")
            hb_settlement_cost_map.put("abnormal_event_cost_id",ab_cost_event.id)
            hb_settlement_cost_map.put("pricing_method",ab_cost_event.pricing_method)

            settlement_cost_list.add(hb_settlement_cost_map)
        })
    }
    logmsg("=====要新增的费用明细为"+common.toJson(settlement_cost_list))
    if(settlement_cost_list.size()>0){
        $.queryService.batchInsert("tm_settlement_cost",settlement_cost_list);
        var checkHbStageMap = common.hashMap();
        for (var abi = 0; abi < settlement_cost_list.length; abi++) {
          if (!checkHbStageMap[settlement_cost_list[abi].shipment_no]) {
            var checkList1 = common.arrayList();
            checkList1.add(settlement_cost_list[abi]);
            checkHbStageMap.put(settlement_cost_list[abi].shipment_no, checkList1)
          }else {
            checkHbStageMap.get(settlement_cost_list[abi].shipment_no).add(settlement_cost_list[abi])
          }
        }
        //判断后补费用的审批阶段
        for (var key in checkHbStageMap) {
          var settlementData = settlementMap.get(key);
          var settlement_cost_ab_list = checkHbStageMap.get(key);
          if (!common.isNullOrEmpty(settlementData) && !common.isNullOrEmpty(settlement_cost_ab_list) && settlement_cost_ab_list.length > 0) {
            if (settlementData.execute_bu == 'CMBU' && settlementData.order_type.toString().indexOf("国际") >= 0) {
              var checkStageReturnMap = common.check_settlement_stage_for_log($, null, settlementData, null, settlement_cost_ab_list);
              var flag = checkStageReturnMap.flag;
              var isOutbondAcSetFlag = checkStageReturnMap.isOutbondAcSetFlag;
              logmsg("======isOutbondAcSetFlag====="+isOutbondAcSetFlag)
              var isCmbuOverseaFailShipmentCostIdList = checkStageReturnMap.isCmbuOverseaFailShipmentCostIdList;
              if (flag == false && (common.isNullOrEmpty(isCmbuOverseaFailShipmentCostIdList) || isCmbuOverseaFailShipmentCostIdList.length <= 0)) {
                for (var abi = 0; abi < settlement_cost_ab_list.length; abi++) {
                  settlement_cost_ab_list[abi].put("settlement_stage", "TRINA.LOG_AUDIT");
                  if (isOutbondAcSetFlag == 'YES') {
                    settlement_cost_ab_list[abi].put("is_cms_match_wrong", "1");
                  }else {
                    settlement_cost_ab_list[abi].put("is_cms_match_wrong", "0");
                  }
                }
                $.queryService.batchUpdate("tm_settlement_cost", settlement_cost_ab_list, "settlement_stage", "is_cms_match_wrong")
              }else if (!common.isNullOrEmpty(isCmbuOverseaFailShipmentCostIdList) && isCmbuOverseaFailShipmentCostIdList.length > 0) {
                if (isOutbondAcSetFlag == 'YES') {
                  $.queryService.createUpdate("tm_settlement_cost")
                      .in("id", isCmbuOverseaFailShipmentCostIdList)
                      .set("settlement_stage", "TRINA.LOG_AUDIT")
                      .set("is_cms_match_wrong", "1")
                      .update();
                }else {
                  $.queryService.createUpdate("tm_settlement_cost")
                      .in("id", isCmbuOverseaFailShipmentCostIdList)
                      .set("settlement_stage", "TRINA.LOG_AUDIT")
                      .set("is_cms_match_wrong", "0")
                      .update();
                }
              }
            }
          }
        }
    }

    //判断是否需要生成结算单
    var execute_bu = '';
    if (createSettlementBsNoList.length > 0) {
      //无结算单的shipment_no，检查状态是否为已完成或已关闭，是则生成结算单
      var checkBsForCreateSettlementList = $.queryService.select("tm_shipment").in("shipment_no", createSettlementBsNoList).findAll("id","confirm_status","complete_status","execute_bu");
      for (var i = 0; i < checkBsForCreateSettlementList.length; i++) {
        execute_bu = checkBsForCreateSettlementList[i].execute_bu
        if (checkBsForCreateSettlementList[i].complete_status == 'COMPLETED' || checkBsForCreateSettlementList[i].complete_status == 'CLOSED') {
          createSettlementBsIdList.add(checkBsForCreateSettlementList[i].id);
        }
      }
    }
    if (createSettlementBsIdList.length > 0) {
      //需要生成结算单
      var base_manage_list= common.arrayList();
      if (execute_bu == 'TBU') {
        base_manage_list = $.queryService.select("tm_base_active_query").eq("query_type","BUSINESS_TYPE_TO_PROJECT_MANAGER_CONFIRM").findAll("des")
      }
      common.tm_generate_settlement($,execute_bu,createSettlementBsIdList,base_manage_list,null)
    }
    //费用汇总
    if (allBsNoList.length > 0) {
      var map = common.calculateTotalCost($,allBsNoList,'shipment');
      for (var key1 in map) {
        logmsg("=========key1=======" + key1);
        var exchange_rate_map = map.get(key1).exchange_rate_map
        var currency = map.get(key1).currency
        var total_actual_cost = map.get(key1).total_actual_cost
        var total_base_cost = map.get(key1).total_base_cost
        var total_extra_cost = map.get(key1).total_extra_cost
        var total_adjustment_cost = map.get(key1).total_adjustment_cost
        var total_abnormal_cost = map.get(key1).total_abnormal_cost
        $.queryService.createUpdate("tm_shipment")
            .eq("shipment_no",key1)
            .set("total_actual_cost",total_base_cost)
            .set("total_base_cost",total_base_cost)
            .update();
        $.queryService.createUpdate("tm_settlement")
            .eq("shipment_no",key1)
            .set("currency",currency)
            .set("total_actual_cost",total_actual_cost)
            .set("total_base_cost",total_base_cost)
            .set("total_extra_cost",total_extra_cost)
            .set("total_adjustment_cost",total_adjustment_cost)
            .set("total_abnormal_cost",total_abnormal_cost)
            .update();
        for (var key2 in exchange_rate_map) {
          logmsg("=========key2=======" + key2);
          $.queryService.createUpdate("tm_shipment_cost")
              .eq("shipment_no",key1)
              .eq("currency",key2)
              .set("exchange_rate",exchange_rate_map.get(key2))
              .update();
          $.queryService.createUpdate("tm_settlement_cost")
              .eq("shipment_no",key1)
              .eq("currency",key2)
              .set("exchange_rate",exchange_rate_map.get(key2))
              .update();
        }
      }
    }

    //250611 gaoyang 后补费用自动分摊
    var hbGenShareList = common.arrayList();
    var settlementCostIdListForMatchBudget = common.arrayList();
    for (var ii = 0; ii < settlement_cost_list.length; ii++) {
      if (settlement_cost_list[ii].is_hb == '1') {
        hbGenShareList.add(settlement_cost_list[ii])
        settlementCostIdListForMatchBudget.add(settlement_cost_list[ii].id)
      }
    }
    if (hbGenShareList.length > 0) {
      common.shareTmSettlementCostForLine($,hbGenShareList);
    }
    //触发匹配预算号
    if (settlementCostIdListForMatchBudget.length > 0) {
      logmsg("=======settlementCostIdListForMatchBudget========" + settlementCostIdListForMatchBudget.length)
      var settlement_cost_share_list=$.queryService.select("tm_settlement_cost_share_with_shipment").in("settlement_cost_id",settlementCostIdListForMatchBudget).findAll()
      var check_map=common.hashMap()
      var check_map2=common.hashMap()
      logmsg("=======settlement_cost_share_list========" + settlement_cost_share_list.length)
      logmsg("=======execute_bu========" + execute_bu)
      if (settlement_cost_share_list.length > 0) {
        common.match_tax_rate_erp_type($,settlement_cost_share_list,settlement_cost_share_list[0].execute_bu)
        common.match_budget_id($,settlement_cost_share_list,check_map,check_map2,settlement_cost_share_list[0].execute_bu)
      }
    }
}

/**
* 异常管理--》异常事件处理记录
* 描述: 承运商、物流、单证/关务、采购审批操作的时候，把操作日志记录处理表。
* @param $  user用户; opinion意见措施;
* @auth hss 20241028
*/
common.abnormal_event_log = function($,time, user, opinion) {
      var logMap = common.hashMap();
          logMap.put("processing_time",time);//操作时间
          logMap.put("processing_person",user);//操作用户
          logMap.put("handling_measures",opinion);//措施意见files
      $.queryService.insert("tm_abnormal_event_correction", logMap);
}

/**
* 异常管理--》新增保存
* 描述: 1、单选一条基础订单/运单，点击[新建异常]按钮; hss 20250512调整需要: 需支持勾选多条数据，生成多条异常;
        2、界面弹出异常录入弹窗, 弹窗提供异常事件头信息录入、费用明细录入;
        3、弹窗提供三个按钮:
            3.1、取消：关闭弹窗，无逻辑处理；
            3.2、确定：提交弹窗上的异常及费用明细信息至后台校验并保存至数据库，关闭弹窗；
            3.3、保存并新增：提交弹窗上的异常及费用明细信息至后台校验并保存至数据库，不关闭弹窗并清空信息，使得用户可以录入下一条异常及其费用明细。
* @param $
* @auth hss 20241025
*/
actions.abnormal_new_save = function($, namespace, request, response) {
    logger.info("===================开始执行》新增异常按钮========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var aux = actionData.aux;//获取弹出框数据
    var userName = $.userName;//当前登录用户
    var userDate = $.queryService.select("tm_user_role_query").eq("user_gid", userName).find();
    var list = common.arrayList(); //list存放dataset数据集
    var rows = aux.selectedRows;
    logger.info("rows============1==="+common.toJson(rows))
    logger.info("rows.length=======1========"+rows.length)
    var linesList = aux.costList;//明细
    var header = aux.addEvent;//头
    var orrInsertMap = common.hashMap();
    logger.info("linesList==============="+linesList)

    //250918 gaoyang 增加单证关务相关费用项需单独录入校验
    var expenseDetailsList = $.queryService.select("md_base_data").eq("query_type", "expense_details").eq("execute_bu",rows[0].execute_bu).findAll()
    var expenseDetailsMap = common.hashMap();
    for (var i = 0; i < expenseDetailsList.length; i++) {
      expenseDetailsMap.put(expenseDetailsList[i].des, 1);
    }
    var isCusRateItemSet = new java.util.HashSet();
    var noCusRateItemSet = new java.util.HashSet();
    for (var i = 0; i < linesList.length; i++) {
      if (expenseDetailsMap[linesList[i].rate_item]) {
        isCusRateItemSet.add(linesList[i].rate_item)
      }else {
        noCusRateItemSet.add(linesList[i].rate_item)
      }
    }
    if (isCusRateItemSet.size() > 0 && noCusRateItemSet.size() > 0) {
      throw '录入的费用项中包含关务相关的费用项'+ isCusRateItemSet +'，请单独登记异常';
    }
    //判断费用是否为该运输段的
    var abnormal_cost_base_list = $.queryService.select("tm_abnorma_cost_base_query").eq("execute_bu",rows[0].execute_bu).findAll()
    logmsg("====查到的费用为"+common.toJson(abnormal_cost_base_list))
    if(common.isNullOrEmpty(rows[0].shipment_type_label)){
        var lne= $.queryService.select("choice").eq("category","lane_type").eq("value",header.shipment_type).find()
        rows[0].shipment_type_label=lne.label
    }
    logmsg("====rows[0].shipment_type_label"+rows[0].shipment_type_label)

    abnormal_cost_base_list.forEach(function (ab){
        for (var kk = 0; kk < linesList.length; kk++) {
            if(ab.sou1==linesList[kk].rate_item){
                //判断该费用项是否为该运输段的
                var order_type1='国内'
                if(rows[0].order_type.indexOf("国际")>=0){
                    order_type1='国际'
                }
                if((!common.isNullOrEmpty(ab.sou_order_type) && ab.sou_order_type.indexOf(order_type1)<0) || (!common.isNullOrEmpty(ab.sou_shipment_type) && ab.sou_shipment_type.indexOf(rows[0].shipment_type_label)<0)){
                    throw linesList[kk].rate_item+'费用项与勾选单据运输段类型不匹配,请检查'
                }
            }
        }
    })
    //250902 gaoyang 增加运单录入的异常是否按票判断
    var isBsAbnormal = false;//是否运单录入的异常
    if (!common.isNullOrEmpty(rows[0].shipment_no)) {
      isBsAbnormal = true;
    }
    var isRateBlCost = common.arrayList();
    var isRateBsCost = common.arrayList();
    for (var i = 0; i < linesList.length; i++) {
      var pricing_method = linesList[i].pricing_method;
      if (common.isNullOrEmpty(pricing_method)) {
        throw '计价方式不能为空'
      }
      if (pricing_method == '按柜' || pricing_method == '按车') {
        isRateBsCost.add(linesList[i]);//按柜费用明细
      }else {
        isRateBlCost.add(linesList[i]);//按票费用明细
      }
    }

    //如果有按票费用，则判断是否为运单来的异常，是则按有误基础订单分组，有基础订单的走后续按票、无基础订单的按按柜逻辑存入
    var hasObBsList = common.arrayList(); //有基础订单的运单
    var noObBsList = common.arrayList();  //无基础订单的运单
    var noObBsRateBsNoMap = common.hashMap(); //无基础订单的按票运单
    if (isRateBlCost.length > 0 && isBsAbnormal) {
      for (var i = 0; i < rows.length; i++) {
        if (common.isNullOrEmpty(rows[i].order_base_no) || common.isNullOrEmpty(rows[i].order_base_id)) {
          noObBsList.add(rows[i])
          if (!common.isNullOrEmpty(rows[i].bl_no)) {
            if (!noObBsRateBsNoMap[rows[i].bl_no]) {
              noObBsRateBsNoMap.put(rows[i].bl_no, '1')
            }
            if (rows[i].is_rate_bs == '1') {
              noObBsRateBsNoMap.put(rows[i].bl_no, rows[i].shipment_no)
            }
          }
        }else {
          hasObBsList.add(rows[i])
        }
      }
    }

    for (var key in noObBsRateBsNoMap) {
      if (noObBsRateBsNoMap.get(key) == '1') {
        //等于1代表未收集到按票的单据，则任取一个
        for (var i = 0; i < noObBsList.length; i++) {
          if (noObBsList[i].bl_no = key) {
            noObBsRateBsNoMap.put(rows[i].bl_no, noObBsList[i].shipment_no);
          }
        }
      }
    }

    //===循环处理提交记录====
    var eventId="",i=0;
    if ((isBsAbnormal && isRateBsCost.length > 0) || !isBsAbnormal || linesList.length <= 0 || noObBsRateBsNoMap.size()>0) {
      //(运单来的异常 且 有按柜的费用) 或 基础订单来的异常 ====>走原始逻辑
      rows.forEach(function(row){
        var orderId="",shipmentId="";
        var blNo="",insertName;//提单号
        var bookingNo="",piNo=""//托书号\pi号
        if(common.isNullOrEmptyNew(row.shipment_no)){
            //如果运单为空，则是基础订单异常
            orderId= row.id;
            insertName =  row.insert_user;
            piNo=row.opi_number;
        }else{
            shipmentId=row.id;
            piNo=row.pi_no;
            //如果是运单，则取运输订单创建人。
          //var oreList= $.queryService.select("tm_order_release").eq("order_no",row.order_no).findAll("insert_user");
          if (!orrInsertMap[row.order_no]) {
            var select_sql="select insert_user from tri_tm_order_release where order_no='"+row.order_no+"'";
            var oreList = $.queryService.jdbcTemplate.queryForList(select_sql);
            insertName = oreList.size()==0?"":oreList[0].insert_user;
            orrInsertMap.put(row.order_no, insertName)
          }else {
            insertName = orrInsertMap.get(row.order_no)
          }
        }
        blNo = row.bl_no;
        bookingNo= row.booking_no;
        //判断承运商为空
        if(common.isNullOrEmptyNew(row.carrier)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.approve_consistent.booking_order");
        }
        //调用公共方法获取每个id值
        logger.info("rowID==============="+row.id)
        logger.info("header.event_id==============="+header.event_id)
        if(header.event_id!=null){
            common.new_eventId ($, row, header.event_id);
        }
        //查询一级异常是否存在基础数据，防止黏贴复制。
        var oneEvel= $.queryService.select("tm_level_abnorma_query").eq("des",header.one_level_abnormal).count();
            if(oneEvel==0){
                throw '一级异常不存在或者失效，请联系管理员维护对应的基础参数！'
            }

        logger.info("row.eventId=========="+row.eventId)
        var headerMap = common.hashMap();//头表信息
        var execute_bu = row.execute_bu;
        //查询用户信息，根据角色信息判断走那个流程
        // var userDate = $.queryService.select("tm_user_role_query").eq("user_gid", userName).find();
            if(userDate!=null){
                if(userDate.role__role_name=="承运商"){
                    headerMap.put("processing_stage","TRINA.SER_AUDIT");

                }else if(userDate.role__role_name=="物流"){
                    headerMap.put("processing_stage","TRINA.LOG_AUDIT");

                }else{
                   headerMap.put("processing_stage","TRINA.SER_AUDIT");
                }
            }
            headerMap.put("status","New");//异常状态
            headerMap.put("one_level_abnormal",header.one_level_abnormal);//一级异常
            headerMap.put("two_level_abnormal",header.two_level_abnormal);//二级异常
            headerMap.put("person_liable",header.person_liable);//责任人
            headerMap.put("occur_location",header.occur_location);//发生地点
            headerMap.put("occur_time",header.occur_time);//发生时间
            headerMap.put("abnormal_reason",header.abnormal_reason);//异常原因
            headerMap.put("abnormal_file",header.abnormal_file);//异常文件
            headerMap.put("shipment_type",(common.isNullOrEmpty(row.shipment_type) ? header.shipment_type : row.shipment_type));//运输段
            headerMap.put("order_base_id",orderId);//基地订单ID
            headerMap.put("order_base_no",row.order_base_no);//基地订单号
            headerMap.put("shipment_id",shipmentId);//运单id
            headerMap.put("shipment_no",row.shipment_no);//运单号
            headerMap.put("execute_bu",execute_bu);//execute_bu来源
            headerMap.put("bl_no",blNo);//提单号
            headerMap.put("booking_no",bookingNo);//托书号
            headerMap.put("sub_pi",row.sub_pi);
            headerMap.put("pi_no",piNo);//piNo号

            //2025/2/21 新增单据类型、创建人、工作组等
            headerMap.put("order_type",row.order_type);
            headerMap.put("business_type",row.business_type);
            headerMap.put("log_work_group",row.log_work_group);
            headerMap.put("cms_work_gourp",row.cms_work_gourp);
            headerMap.put("original_insert_user",insertName);
            headerMap.put("carrier_id",row.carrier_id);//承运商
            headerMap.put("carrier_name",row.carrier);
        //查询是否存在数据
       var abnormalEvent = $.queryService.select("tm_abnormal_event").eq("id", row.eventId).find();
       logger.info("abnormalEvent==============="+abnormalEvent)
       if(abnormalEvent==null){
            $.queryService.insert("tm_abnormal_event", headerMap);
            //赋值
            row.eventId=row.eventId==null?headerMap.id:row.eventId;
            eventId += (headerMap.id+":"+row.id) + "-";
         }else{
           // logger.info("===abnormalEvent==="+header.event_id)
            if(abnormalEvent.status != "New"){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_new_save.save_status")
            }
            $.queryService.createUpdate("tm_abnormal_event").set(headerMap).eq("id", row.eventId).update();
            eventId += (abnormalEvent.id+":"+row.id) + "-";
       }

        //====费用明细====
        var lines = linesList;
        if (isBsAbnormal) {
          lines = isRateBsCost;
        }
        for (var j = 0; j < lines.length; j++) {
          var lineList = lines[j];
          // linesList.forEach(function(lineList){
            logger.info("lineList==============="+lineList)
            var deleteCode=lineList.get("_TX_CODE")
            if(deleteCode=="D") {
              $.queryService.delete('tm_abnormal_event_cost').eq("abnormal_event_id", row.eventId).eq("currency", lineList.currency).eq("rate_item", lineList.rate_item).execute();

            }else{
              if(common.isNullOrEmpty(lineList.rate_item)){
                throw "费用明细对应费用项不能为空！"
              }
              if(common.isNullOrEmpty(lineList.cost_classification)){
                throw "费用大类不能为空！"
              }
              if(common.isNullOrEmpty(lineList.currency)){
                throw "币种不能为空！"
              }
              if(common.isNullOrEmpty(lineList.money)){
                throw "存在异常费用项目，金额不能为空！"
              }
              //查询费用项和币种是否存在，防止复制黏贴
              var costBase= $.queryService.select("tm_abnorma_cost_base_query").eq("sou1",lineList.rate_item).eq("execute_bu", (execute_bu=='MMBU' ? 'CMBU' : execute_bu)).count();
              if(costBase==0){
                throw '费用项['+ lineList.rate_item +']不存在或者失效，请联系管理员维护对应的基础参数！'
              }
              var rateCurrency= $.queryService.select("rate_currency").eq("code",lineList.currency).count();
              if(rateCurrency==0){
                throw '币种['+ lineList.currency +']不存在，请联系管理员维护对应的基础参数！'
              }
              //查询费用明细是否存在重复：费用类型+币种
              var billCount = $.queryService.select("tm_abnormal_event_cost").eq("rate_item", lineList.rate_item).eq("currency", lineList.currency).eq("abnormal_event_id",row.eventId).findAll();
              if(deleteCode=="I" && billCount.size()>0){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_new_save.rate_item")
              }

              var lineMap = common.hashMap();//明细表信息
              lineMap.put("rate_item",lineList.rate_item);//费用项
              lineMap.put("cost_classification",lineList.cost_classification);//费用大类
              lineMap.put("money",lineList.money);//金额
              lineMap.put("currency",lineList.currency);//币种
              lineMap.put("remark",lineList.remark);//备注
              lineMap.put("files",lineList.files);//文件
              lineMap.put("abnormal_event_id",row.eventId);//关联id
              lineMap.put("pricing_method",lineList.pricing_method);//计价方式
              if(i==0){
                list.add(lineMap);
              }
              if(billCount.size()>0){
                $.queryService.createUpdate("tm_abnormal_event_cost").set(lineMap).eq("id", billCount[0].id).update();
              } else{
                $.queryService.insert("tm_abnormal_event_cost", lineMap);
              }
            }
          // });
        }

        if (!common.isNullOrEmpty(row.shipment_no) && row.shipment_no == noObBsRateBsNoMap.get(blNo)) {
          var lines2 = isRateBlCost;
          for (var j = 0; j < lines2.length; j++) {
            var lineList = lines2[j];
            // linesList.forEach(function(lineList){
              logger.info("lineList==============="+lineList)
              var deleteCode=lineList.get("_TX_CODE")
              if(deleteCode=="D") {
                $.queryService.delete('tm_abnormal_event_cost').eq("abnormal_event_id", row.eventId).eq("currency", lineList.currency).eq("rate_item", lineList.rate_item).execute();

              }else{
                if(common.isNullOrEmpty(lineList.rate_item)){
                  throw "费用明细对应费用项不能为空！"
                }
                if(common.isNullOrEmpty(lineList.cost_classification)){
                  throw "费用大类不能为空！"
                }
                if(common.isNullOrEmpty(lineList.currency)){
                  throw "币种不能为空！"
                }
                if(common.isNullOrEmpty(lineList.money)){
                  throw "存在异常费用项目，金额不能为空！"
                }
                //查询费用项和币种是否存在，防止复制黏贴
                var costBase= $.queryService.select("tm_abnorma_cost_base_query").eq("sou1",lineList.rate_item).eq("execute_bu", (execute_bu=='MMBU' ? 'CMBU' : execute_bu)).count();
                if(costBase==0){
                  throw '费用项['+ lineList.rate_item +']不存在或者失效，请联系管理员维护对应的基础参数！'
                }
                var rateCurrency= $.queryService.select("rate_currency").eq("code",lineList.currency).count();
                if(rateCurrency==0){
                  throw '币种['+ lineList.currency +']不存在，请联系管理员维护对应的基础参数！'
                }
                //查询费用明细是否存在重复：费用类型+币种
                var billCount = $.queryService.select("tm_abnormal_event_cost").eq("rate_item", lineList.rate_item).eq("currency", lineList.currency).eq("abnormal_event_id",row.eventId).findAll();
                if(deleteCode=="I" && billCount.size()>0){
                  throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_new_save.rate_item")
                }

                var lineMap = common.hashMap();//明细表信息
                lineMap.put("rate_item",lineList.rate_item);//费用项
                lineMap.put("cost_classification",lineList.cost_classification);//费用大类
                lineMap.put("money",lineList.money);//金额
                lineMap.put("currency",lineList.currency);//币种
                lineMap.put("remark",lineList.remark);//备注
                lineMap.put("files",lineList.files);//文件
                lineMap.put("abnormal_event_id",row.eventId);//关联id
                lineMap.put("pricing_method",lineList.pricing_method);//计价方式
                if(i==0){
                  list.add(lineMap);
                }
                if(billCount.size()>0){
                  $.queryService.createUpdate("tm_abnormal_event_cost").set(lineMap).eq("id", billCount[0].id).update();
                } else{
                  $.queryService.insert("tm_abnormal_event_cost", lineMap);
                }
              }
            // });
          }
        }
        i++;
      });
    }

     eventId = eventId.slice(0, -1);//移除末尾多余的横杆
    logger.info("=eventId======="+eventId)
    header.event_id=eventId;//复制id给前端


    var obEventId="",ii=0;
    if (isBsAbnormal && isRateBlCost.length > 0) {
      //运单来的异常 且 有按票的费用
      //获取基础订单号set清单
      var obCheckMap = common.hashMap();
      logger.info("hasObBsList============2==="+hasObBsList)
      logger.info("hasObBsList.length=======2========"+hasObBsList.length)
      for (var j = 0; j < hasObBsList.length; j++) {
        logger.info("j==============="+j)
        logger.info("obCheckMap==============="+obCheckMap)
        var blRow = hasObBsList[j];
        if (common.isNullOrEmpty(blRow.order_base_no) || common.isNullOrEmpty(blRow.order_base_id)) {
          throw '运单['+ blRow.shipment_no +']无所属基础订单，无法录入按票费用'
        }

        //调用公共方法获取每个id值
        logger.info("shipment_no==============="+blRow.shipment_no)
        logger.info("rowID==============="+blRow.id)
        logger.info("header.bl_event_id==============="+header.bl_event_id)
        if(header.bl_event_id!=null){
          common.new_eventId($, blRow, header.bl_event_id);
        }
        //查询是否存在数据
        var abnormalEvent = $.queryService.select("tm_abnormal_event").eq("id", blRow.blEventId).find();
        logger.info("abnormalEvent==============="+abnormalEvent)
        if (!obCheckMap[blRow.order_base_no]) {
          var orderBaseId = blRow.order_base_id;
          var orderBaseNo = blRow.order_base_no;
          var piNo = blRow.pi_no;
          var blNo = blRow.bl_no;
          var bookingNo = blRow.booking_no;
          var insertName;

          if (!orrInsertMap[blRow.order_no]) {
            var select_sql="select insert_user from tri_tm_order_release where order_no='"+blRow.order_no+"'";
            var oreList = $.queryService.jdbcTemplate.queryForList(select_sql);
            insertName = oreList.size()==0?"":oreList[0].insert_user;
            orrInsertMap.put(blRow.order_no, insertName)
          }else {
            insertName = orrInsertMap.get(blRow.order_no)
          }

          //判断承运商为空
          if(common.isNullOrEmptyNew(blRow.carrier)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.approve_consistent.booking_order");
          }

          //查询一级异常是否存在基础数据，防止黏贴复制。
          var oneEvel= $.queryService.select("tm_level_abnorma_query").eq("des",header.one_level_abnormal).count();
          if(oneEvel==0){
            throw '一级异常不存在或者失效，请联系管理员维护对应的基础参数！'
          }

          logger.info("blRow.blEventId=========="+blRow.blEventId)
          var headerMap = common.hashMap();//头表信息
          var execute_bu = blRow.execute_bu;

          //查询用户信息，根据角色信息判断走那个流程
          if(userDate!=null){
            if(userDate.role__role_name=="承运商"){
              headerMap.put("processing_stage","TRINA.SER_AUDIT");
            }else if(userDate.role__role_name=="物流"){
              headerMap.put("processing_stage","TRINA.LOG_AUDIT");
            }else{
             headerMap.put("processing_stage","TRINA.SER_AUDIT");
            }
          }

          headerMap.put("status","New");//异常状态
          headerMap.put("one_level_abnormal",header.one_level_abnormal);//一级异常
          headerMap.put("two_level_abnormal",header.two_level_abnormal);//二级异常
          headerMap.put("person_liable",header.person_liable);//责任人
          headerMap.put("occur_location",header.occur_location);//发生地点
          headerMap.put("occur_time",header.occur_time);//发生时间
          headerMap.put("abnormal_reason",header.abnormal_reason);//异常原因
          headerMap.put("abnormal_file",header.abnormal_file);//异常文件
          headerMap.put("shipment_type",blRow.shipment_type);//运输段
          headerMap.put("order_base_id",orderBaseId);//基地订单ID
          headerMap.put("order_base_no",orderBaseNo);//基地订单号
          headerMap.put("shipment_id",null);//运单id
          headerMap.put("shipment_no",null);//运单号
          headerMap.put("execute_bu",execute_bu);//execute_bu来源
          headerMap.put("bl_no",blNo);//提单号
          headerMap.put("booking_no",bookingNo);//托书号
          headerMap.put("sub_pi",blRow.sub_pi);
          headerMap.put("pi_no",piNo);//piNo号

          //2025/2/21 新增单据类型、创建人、工作组等
          headerMap.put("order_type",blRow.order_type);
          headerMap.put("business_type",blRow.business_type);
          headerMap.put("log_work_group",blRow.log_work_group);
          headerMap.put("cms_work_gourp",blRow.cms_work_gourp);
          headerMap.put("original_insert_user",insertName);
          headerMap.put("carrier_id",blRow.carrier_id);//承运商
          headerMap.put("carrier_name",blRow.carrier);

          if(abnormalEvent==null){
            $.queryService.insert("tm_abnormal_event", headerMap);
            //赋值
            blRow.blEventId=blRow.blEventId==null?headerMap.id:blRow.blEventId;
            obEventId += (headerMap.id+":"+blRow.id) + "-";
           }else{
           // logger.info("===abnormalEvent==="+header.event_id)
            if(abnormalEvent.status != "New"){
              throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_new_save.save_status")
            }
            $.queryService.createUpdate("tm_abnormal_event").set(headerMap).eq("id", blRow.blEventId).update();
            obEventId += (abnormalEvent.id+":"+blRow.id) + "-";
          }

          //====费用明细====
          var lines = isRateBlCost;
          for (var k = 0; k < lines.length; k++) {
            var lineList = lines[k];
            logger.info("lineList==============="+lineList)
            var deleteCode=lineList.get("_TX_CODE")
            if(deleteCode=="D") {
              $.queryService.delete('tm_abnormal_event_cost').eq("abnormal_event_id", blRow.blEventId).eq("currency", lineList.currency).eq("rate_item", lineList.rate_item).execute();
            }else{
              if(common.isNullOrEmpty(lineList.rate_item)){
                throw "费用明细对应费用项不能为空！"
              }
              if(common.isNullOrEmpty(lineList.cost_classification)){
                throw "费用大类不能为空！"
              }
              if(common.isNullOrEmpty(lineList.currency)){
                throw "币种不能为空！"
              }
              if(common.isNullOrEmpty(lineList.money)){
                throw "存在异常费用项目，金额不能为空！"
              }
              //查询费用项和币种是否存在，防止复制黏贴
              var costBase= $.queryService.select("tm_abnorma_cost_base_query").eq("sou1",lineList.rate_item).eq("execute_bu", (execute_bu=='MMBU' ? 'CMBU' : execute_bu)).count();
              if(costBase==0){
                throw '费用项['+ lineList.rate_item +']不存在或者失效，请联系管理员维护对应的基础参数！'
              }
              var rateCurrency= $.queryService.select("rate_currency").eq("code",lineList.currency).count();
              if(rateCurrency==0){
                throw '币种['+ lineList.currency +']不存在，请联系管理员维护对应的基础参数！'
              }
              //查询费用明细是否存在重复：费用类型+币种
              var billCount = $.queryService.select("tm_abnormal_event_cost").eq("rate_item", lineList.rate_item).eq("currency", lineList.currency).eq("abnormal_event_id",blRow.blEventId).findAll();
              if(deleteCode=="I" && billCount.size()>0){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_new_save.rate_item")
              }

              var lineMap = common.hashMap();//明细表信息
              lineMap.put("rate_item",lineList.rate_item);//费用项
              lineMap.put("cost_classification",lineList.cost_classification);//费用大类
              lineMap.put("money",lineList.money);//金额
              lineMap.put("currency",lineList.currency);//币种
              lineMap.put("remark",lineList.remark);//备注
              lineMap.put("files",lineList.files);//文件
              lineMap.put("abnormal_event_id",blRow.blEventId);//关联id
              lineMap.put("pricing_method",lineList.pricing_method);//计价方式
              if(ii==0){
                list.add(lineMap);
              }
              if(billCount.size()>0){
                $.queryService.createUpdate("tm_abnormal_event_cost").set(lineMap).eq("id", billCount[0].id).update();
              } else{
                $.queryService.insert("tm_abnormal_event_cost", lineMap);
              }
            }
          }
          ii++;

          obCheckMap.put(blRow.order_base_no, blRow.blEventId);
        }else {
          logger.info("obCheckMap.get(blRow.order_base_no)==============="+obCheckMap.get(blRow.order_base_no))
          if(abnormalEvent==null){
            //赋值
            blRow.blEventId=blRow.blEventId==null?headerMap.id:blRow.blEventId;
            obEventId += (headerMap.id+":"+blRow.id) + "-";
           }else{
           // logger.info("===abnormalEvent==="+header.event_id)
            if(abnormalEvent.status != "New"){
              throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_new_save.save_status")
            }
            obEventId += (abnormalEvent.id+":"+blRow.id) + "-";
          }
          blRow.blEventId = obCheckMap.get(blRow.order_base_no);
        }
        logger.info("j=========2======"+j)
      }
    }

    obEventId = obEventId.slice(0, -1);//移除末尾多余的横杆
   logger.info("=obEventId======="+obEventId)
   header.bl_event_id=obEventId;//复制id给前端

    var valueList = common.arrayList();
    //250902 gaoyang 保存后清空界面
    valueList.addAll(list);
    for (var i = 0; i < valueList.length; i++) {
      valueList[i].put("_TX_CODE","U");//关联id
    }
    //查询参数返回给费用明细页面
	response.code = "dataset";
	response.data = {
		name: "tm_abnormal_event_page__cost",
		value: {
			"rows": valueList
		}
	};
  //弹出框数据，主数据
   header.pass = 1;
   header.cost = list;
  var mapT = {
  	name: "addEvent",
  	value: header
  };
  response.appendCode('dataset');
  response.appendData(mapT);
  response.message = "保存成功";
 }

 //新增多条数据对比
 common.new_eventId = function ($, row, str){
    var parts = str.split('-');//分割横杆
    // 转为键值对数组
    for (var i = 0; i < parts.length; i++) {
        var listm = parts[i].split(':');
        logger.info("=listm[1]========="+listm[1])
       if(listm[1] ==row.id){
         row.put("eventId", listm[0])
         row.put("blEventId", listm[0])
       }
    };

}

 /**
* 异常管理--》导入异常信息
* 描述: 1、根据模板导入异常信息。运单号、基础订单号+一级异常的异常数据作为业务主键的识别；
        2、运单号、基础订单号不能同时为空;
* @param $
* @auth hss 20241025
*/
actions.abnormal_new_import = function($, namespace, request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    var row;
    var headMap=common.hashMap() //插入的头部构造
    //对每一条数据进行操作
    for (var i = 0; i < rows.length; i++) {
        var lineMap=  common.hashMap();//明细数据
        var abEvent;
        logger.info("==="+rows[i])
           row=rows[i].header; //头数据
       var line=rows[i].cost.rows;//明细数据
       var number=i+1;
       var argsOrder =[number,row.order_base_no];
       var argsShipment =[number,row.shipment_no];
       logger.info("=222=="+row.shipment_no+"====="+row.order_base_no)
         //判断订单和运单不能同时为空
         if(row.shipment_no==null || row.shipment_no==""){
              //运单为空、订单为空
              if(row.order_base_no==null || row.order_base_no==""){
                 var args= [number];
                 throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_new_import.for_empty", args, "默认内容");
              }else{
                //运单为空，订单不为空
                abEvent = $.queryService.select("tm_abnormal_event").eq("one_level_abnormal", row.one_level_abnormal)
                                             .eq("order_base_no",row.order_base_no).find();
                if(abEvent!=null && abEvent.status!="New"){
                   throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_new_import.status", argsOrder, "默认内容");
                }
              }
         }else{
            logger.info("=33333=="+row.one_level_abnormal)
             //运单不为空，订单为空
            if(row.order_base_no==null || row.order_base_no==""){
                 abEvent = $.queryService.select("tm_abnormal_event").eq("one_level_abnormal", row.one_level_abnormal)
                                            .eq("shipment_no",row.shipment_no).find();
                 if(abEvent!=null && abEvent.status!="New"){
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_new_import.status", argsShipment, "默认内容");
                 }
            }else{
                 //运单不为空，订单也不为空
                abEvent = $.queryService.select("tm_abnormal_event").eq("one_level_abnormal", row.one_level_abnormal)
                             .eq("shipment_no",row.shipment_no).eq("order_base_no",row.order_base_no).find();
                if(abEvent!=null && abEvent.status!="New"){
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_new_import.status", argsShipment, "默认内容");
                }
            }
         }

         var costList = common.arrayList();
         //判断明细重复
         if(abEvent!=null){
                for (var j = 0; j < line.length; j++) {
                    logger.info("=11111=="+line[j].rate_item)
                    var costMap = line[j];
                    var billCount = $.queryService.select("tm_abnormal_event_cost").eq("rate_item", line[j].rate_item).eq("currency", line[j].currency)
                                    .eq("abnormal_event_id",abEvent.id).count();
                    var shipS= row.shipment_no==null?row.order_base_no:row.shipment_no
                    if(billCount>0){
                        throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_new_import.repeat", [number,shipS], "默认内容");
                    }else{
                        costMap.put("abnormal_event_id",abEvent.id);
                        costList.add(costMap)
                    }
                }
               //明细是否插入
              if(costList.size()>0){
                  $.queryService.batchInsert("tm_abnormal_event_cost", costList);
                  return;
              }
         }
         //插入主表异常表
         headMap.put("header",row)
         lineMap.put("rows",line)
         headMap.put("cost",lineMap)
        $.queryService.insert("tm_abnormal_event_query", headMap);
    }
}

/**
* 异常管理--》调整异常审批人
* 描述: 1、管理员可以调整整个流程的指定审批人，但是必须是审批人审批之前。
          如果已经审批，则无法修改；
* @param $
* @auth hss 20241025
*/
actions.abnormal_event_adjust_approver = function($, namespace, request, response) {
    logger.info("===================开始执行》调整异常审批人========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var aux = actionData.aux;//获取弹出框数据
    var userName = $.userName;//当前登录用户
    //===循环处理提交记录====
    rows.forEach(function(row){
        var map = common.hashMap();
        var args= row.code;
            if(row.status=="New"){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_event_adjust_approver.adjust_submit", [args], "默认内容");
            }
        //物流审核人不为空
        if(aux.logistics_gid!=null && aux.logistics_gid!=""){
              if(row.logistics_approver_time!=null && row.logistics_approver_time!=""){
                 throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_event_adjust_approver.adjust_logistics", [args], "默认内容");
              }else{
                 map.put("logistics_approver_user_name",aux.logistics_gid);
                 map.put("logistics_approver_name",aux.logistics);
              }
        }

        //单证/关务审批人不为空
        if(aux.approveruser_gid!=null && aux.approveruser_gid!=""){
            if(row.customs_approver_time!=null && row.customs_approver_time!=""){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_event_adjust_approver.adjust_approveruser", [args], "默认内容");
             }else{
                map.put("customs_approver_user_name",aux.approveruser_gid);
                map.put("customs_approver_name",aux.approveruser);
             }
        }

        //采购审批人不为空
        if(aux.purchaseuser_gid!=null && aux.purchaseuser_gid!=""){
            if(row.purchase_approver_time!=null && row.purchase_approver_time!=""){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_event_adjust_approver.adjust_purchaseuser", [args], "默认内容");
             }else{
                map.put("purchase_approver_user_name",aux.purchaseuser_gid);
                map.put("purchase_approver_name",aux.purchaseuser);
             }
        }

        if(map.size === 0){
             return;
        }
        $.queryService.createUpdate("tm_abnormal_event").set(map).eq("id", row.id).update();
    })
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")
}

actions.default_currency = function($, namespace, request, response) {
    logger.info("===================开始执行》新增异常按钮========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var aux = actionData.aux;//获取弹出框数据
    var list =common.arrayList();
    var costList= aux.costList;

    var shipment_no= aux.shipment_no;
    var order_type= aux.order_type;
    var pricing_method = '按票'
    if (!common.isNullOrEmpty(shipment_no)) {
      if (order_type.indexOf('国内') >= 0) {
        pricing_method = '按车'
      }else {
        pricing_method = '按柜'
      }
    }
    costList.forEach(function(row){
        if(row._TX_CODE=="I"){
            row.currency=common.isNullOrEmpty(row.currency) ? aux.currency : row.currency;
            row.pricing_method=common.isNullOrEmpty(row.pricing_method) ? pricing_method : row.pricing_method;
        }
        row.sou_pricing_method=row.sou_pricing_method;
        list.add(row);
    })
    //查询参数返回给费用明细页面
	response.code = "dataset";
	response.data = {
		name: "tm_abnormal_event_page__cost",
		value: {
			"rows": list
		}
	};
 }

 //异常头查看文件
 actions.abnormalEventViewFiles = function($,namespace, request, response) {
   var aux = request.body.aux;
   var rows = request.body.selectedRows;

   if (rows.length <= 0) {
     throw '出错，请刷新后重试'
   }

   var fileValueList = common.arrayList();
   for (var i = 0; i < rows.length; i++) {
     if (!common.isNullOrEmpty(rows[i].abnormal_file)) {
       fileValueList.add(rows[i].abnormal_file)
     }else if (!common.isNullOrEmpty(rows[i].warehouse_file)) {
         fileValueList.add(rows[i].warehouse_file)
     }

   }
   if (fileValueList.length > 0) {
     common.openFileByNewWindow($, request, response, fileValueList)
   }
 }

 //异常明细查看文件
 actions.abnormalEventLineViewFiles = function($,namespace, request, response) {
   var aux = request.body.aux;
   var rows = request.body.selectedRows;

   if (rows.length <= 0) {
     throw '出错，请刷新后重试'
   }

   var fileValueList = common.arrayList();
   for (var i = 0; i < rows.length; i++) {
     if (!common.isNullOrEmpty(rows[i].files)) {
       fileValueList.add(rows[i].files)
     }
   }
   if (fileValueList.length > 0) {
     common.openFileByNewWindow($, request, response, fileValueList)
   }
 }

 //异常取消
 actions.abnormal_event_cancel = function($,namespace, request, response) {
   var aux = request.body.aux;
   var rows = request.body.selectedRows;
   var errorMessage = '';
   var hbErrorList = common.arrayList();
   var noHbErrorList = common.arrayList();
   var settlementCostList = common.arrayList();
   var settlementCostIdList = common.arrayList();
   var settlementNoSet = new java.util.HashSet();

   if (rows.length <= 0) {
     throw '请勾选至少一条异常操作'
   }
   //1、循环头获取ID
   var abnormalEventIdList = common.arrayList();
   for (var i = 0; i < rows.length; i++) {
     abnormalEventIdList.add(rows[i].id)
   }
   //2、查询所有异常费用明细ID
   logmsg("==========abnormalEventIdList==========" + abnormalEventIdList);
   if (abnormalEventIdList.length > 0) {
     var abnormalEventCostList = $.queryService.select("tm_abnormal_event_cost").in("abnormal_event_id", abnormalEventIdList).findAll();
     logmsg("==========abnormalEventCostList==========" + abnormalEventCostList);
     if (abnormalEventCostList.length > 0) {
       //3、有费用明细，则查询对应结算单装填/后补费用状态
       var abnormalEventCostIdList = common.arrayList();
       for (var i = 0; i < abnormalEventCostList.length; i++) {
         abnormalEventCostIdList.add(abnormalEventCostList[i].id);
       }
       logmsg("==========abnormalEventCostIdList==========" + abnormalEventCostIdList);
       if (abnormalEventCostIdList.length > 0) {
         settlementCostList = $.queryService.select("tm_settlement_cost").in("abnormal_event_cost_id", abnormalEventCostIdList).findAll();
         logmsg("==========settlementCostList==========" + settlementCostList);
         if (settlementCostList.length > 0) {
           var isNotHbSeCostList = common.arrayList();
           for (var i = 0; i < settlementCostList.length; i++) {
             settlementCostIdList.add(settlementCostList[i].id);
             settlementNoSet.add(settlementCostList[i].shipment_no);
             if (settlementCostList[i].is_hb == '1') {
               if (settlementCostList[i].settlement_stage != 'TRINA.SER_AUDIT') {
                 hbErrorList.add(settlementCostList[i]);
               }
             }else {
               isNotHbSeCostList.add(settlementCostList[i].settlement_id);
             }
           }
           logmsg("==========isNotHbSeCostList==========" + isNotHbSeCostList);
           if (isNotHbSeCostList.length > 0) {
             noHbErrorList = $.queryService.select("tm_settlement").in("id", isNotHbSeCostList).ne("settlement_stage", "TRINA.SER_AUDIT").findAll("shipment_no");
           }
         }
       }
     }
     logmsg("==========noHbErrorList==========" + noHbErrorList);
     if (noHbErrorList.length > 0) {
       var errorNoList = common.arrayList();
       for (var i = 0; i < noHbErrorList.length; i++) {
         errorNoList.add(noHbErrorList[i].shipment_no)
       }
       errorMessage = errorMessage+'勾选的异常中对应结算单'+ errorNoList +'的处理阶段处于非承运商阶段，请先联系相关审批人员驳回至承运商阶段；'
     }
     logmsg("==========hbErrorList==========" + hbErrorList);
     if (hbErrorList.length > 0) {
       var msgList = common.arrayList();
       for (var i = 0; i < hbErrorList.length; i++) {
         msgList.add('['+hbErrorList[i].shipment_no+']-['+hbErrorList[i].rate_item+']-['+hbErrorList[i].cost+hbErrorList[i].currency+']')
       }
       errorMessage = errorMessage+'勾选的异常中对应后补费用'+ msgList +'的处理阶段处于非承运商阶段，请先联系相关审批人员驳回至承运商阶段；'
     }

     if (errorMessage == '') {
       //删除结算单费用明细、分摊信息
       logmsg("==========settlementCostIdList==========" + settlementCostIdList);
       if (settlementCostIdList.length > 0) {
         $.queryService.delete("tm_settlement_cost_share").in('settlement_cost_id', settlementCostIdList).execute();
         $.queryService.delete("tm_settlement_cost").in('id', settlementCostIdList).execute();
       }
       //处理运单的总金额字段
       var settlementNoList = common.arrayList();
       settlementNoList.addAll(settlementNoSet)
       if (settlementNoList.length > 0) {
         var map = common.calculateTotalCost($,settlementNoList,'shipment');
         for (var key1 in map) {
           logmsg("=========key1=======" + key1);
           var exchange_rate_map = map.get(key1).exchange_rate_map
           var currency = map.get(key1).currency
           var total_actual_cost = map.get(key1).total_actual_cost
           var total_base_cost = map.get(key1).total_base_cost
           var total_extra_cost = map.get(key1).total_extra_cost
           var total_adjustment_cost = map.get(key1).total_adjustment_cost
           var total_abnormal_cost = map.get(key1).total_abnormal_cost
           $.queryService.createUpdate("tm_shipment")
           .eq("shipment_no",key1)
           .set("total_actual_cost",total_base_cost)
           .set("total_base_cost",total_base_cost)
           .update();
           $.queryService.createUpdate("tm_settlement")
           .eq("shipment_no",key1)
           .set("currency",currency)
           .set("total_actual_cost",total_actual_cost)
           .set("total_base_cost",total_base_cost)
           .set("total_extra_cost",total_extra_cost)
           .set("total_adjustment_cost",total_adjustment_cost)
           .set("total_abnormal_cost",total_abnormal_cost)
           .update();
           for (var key2 in exchange_rate_map) {
             logmsg("=========key2=======" + key2);
             $.queryService.createUpdate("tm_shipment_cost")
             .eq("shipment_no",key1)
             .eq("currency",key2)
             .set("exchange_rate",exchange_rate_map.get(key2))
             .update();
             $.queryService.createUpdate("tm_settlement_cost")
             .eq("shipment_no",key1)
             .eq("currency",key2)
             .set("exchange_rate",exchange_rate_map.get(key2))
             .update();
           }
         }
       }
       //更新异常状态为[已取消]
       $.queryService.createUpdate("tm_abnormal_event").in("id", abnormalEventIdList).set("status", "Canceled").set("processing_stage", "已取消").update();
     }
   }

   if (errorMessage == '') {
     response.code = "none";
     response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")
   }else {
     throw '操作失败：'+errorMessage;
   }
 }
//异常管理-打开
actions.tmAbnormalLogOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]
    //构造panel的空数组数据
    var list=$.queryService.select("tm_abnormal_log").eq("abnormal_event_id",row.id).orderBy("audit_date", "DESC").findAll();
    logmsg("===查到的明细为"+common.toJson(list))
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'tmAbnormalLogOpenPanel',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'tmAbnormalLogOpenPanel.showDialog',
        'rawEventData': 'data'
    }))
}

//异常管理-物流审批打开panel
actions.abnormal_event_logistics_approve_open = function($, namespace, request, response) {
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    logmsg("===rows================="+common.toJson(rows))
    var list = common.arrayList();

    var abnormalEventIdList = common.arrayList();

    var abnormalCodeMap = common.hashMap();
    for (var i = 0; i < rows.length; i++) {
      abnormalEventIdList.add(rows[i].id);
      abnormalCodeMap.put(rows[i].code, 1);
    }

    if (abnormalEventIdList.length > 0) {
      var selectAbnormalCostLineList = $.queryService.select("tm_abnormal_event_cost_query").in("abnormal_event_id", abnormalEventIdList).findAll();
      logmsg("===selectAbnormalCostLineList================="+common.toJson(selectAbnormalCostLineList))
      var rateItemMapByBlNo = common.hashMap();//国际看提单
      var rateItemMapByBsNo = common.hashMap();//国内看运单
      for (var i = 0; i < selectAbnormalCostLineList.length; i++) {
        var bl_no = selectAbnormalCostLineList[i].event__bl_no;
        var shipment_no = selectAbnormalCostLineList[i].event__shipment_no;
        var order_type = selectAbnormalCostLineList[i].event__order_type;
        var rate_item = selectAbnormalCostLineList[i].rate_item;
        var abnormal_event_id = selectAbnormalCostLineList[i].abnormal_event_id;

    		if (!common.isNullOrEmpty(order_type) && order_type.toString().indexOf("国际") >= 0) {
          if (!common.isNullOrEmpty(bl_no) && !common.isNullOrEmpty(rate_item)) {
            if (!rateItemMapByBlNo[bl_no]) {
              var rateItemList = common.arrayList();
              var selectEventIdList = common.arrayList();
              rateItemList.add(rate_item);
              selectEventIdList.add(abnormal_event_id)
              var map = common.hashMap();
              map.put("rateItemList", rateItemList);
              map.put("selectEventIdList", selectEventIdList);
              rateItemMapByBlNo.put(bl_no, map);
            }else {
              rateItemMapByBlNo.get(bl_no).get("rateItemList").add(rate_item);
              rateItemMapByBlNo.get(bl_no).get("selectEventIdList").add(abnormal_event_id);
            }
          }
    		}else {
          if (!common.isNullOrEmpty(shipment_no) && !common.isNullOrEmpty(rate_item)) {
            if (!rateItemMapByBsNo[shipment_no]) {
              var rateItemList = common.arrayList();
              var selectEventIdList = common.arrayList();
              rateItemList.add(rate_item);
              selectEventIdList.add(abnormal_event_id)
              var map = common.hashMap();
              map.put("rateItemList", rateItemList);
              map.put("selectEventIdList", selectEventIdList);
              rateItemMapByBsNo.put(shipment_no, map);
            }else {
              rateItemMapByBsNo.get(shipment_no).get("rateItemList").add(rate_item);
              rateItemMapByBsNo.get(shipment_no).get("selectEventIdList").add(abnormal_event_id);
            }
          }
        }
      }
    }
    logmsg("===rateItemMapByBlNo================="+common.toJson(rateItemMapByBlNo))

    for (var key in rateItemMapByBlNo) {
      logmsg("===key================="+key);
      var rateItemList = rateItemMapByBlNo.get(key).get("rateItemList")
      var selectEventIdList = rateItemMapByBlNo.get(key).get("selectEventIdList")
      logmsg("===rateItemList================="+common.toJson(rateItemList))
      if (!common.isNullOrEmpty(rateItemList) && rateItemList.length > 0) {
        var selectSql = "select a.rate_item from tri_tm_abnormal_event_cost a left join tri_tm_abnormal_event b on a.abnormal_event_id = b.id where b.bl_no = '"+ key +"' and a.rate_item in "+rateItemList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','")+" group by a.rate_item having count(1) > 1"
        logmsg("===selectSql================="+selectSql);
        var selectData = $.queryService.jdbcTemplate.queryForList(selectSql);
        if (selectData.length > 0) {
          var rateItemList2 = common.arrayList();
          for (var i = 0; i < selectData.length; i++) {
            if (!common.isNullOrEmpty(selectData[i].rate_item)) {
              rateItemList2.add(selectData[i].rate_item)
            }
          }
          if (rateItemList2.length > 0) {
            var list1 = $.queryService.select("tm_abnormal_event_cost_query").eq("event__bl_no", key).in("rate_item", rateItemList2).orderBy("rate_item", 'DESC').findAll();
            list.addAll(list1)
          }
        }
      }
    }

    for (var key in rateItemMapByBsNo) {
      logmsg("===key================="+key);
      var rateItemList = rateItemMapByBsNo.get(key).get("rateItemList")
      var selectEventIdList = rateItemMapByBsNo.get(key).get("selectEventIdList")
      logmsg("===rateItemList================="+common.toJson(rateItemList))
      if (!common.isNullOrEmpty(rateItemList) && rateItemList.length > 0) {
        var selectSql = "select a.rate_item from tri_tm_abnormal_event_cost a left join tri_tm_abnormal_event b on a.abnormal_event_id = b.id where b.shipment_no = '"+ key +"' and a.rate_item in "+rateItemList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','")+" group by a.rate_item having count(1) > 1"
        logmsg("===selectSql================="+selectSql);
        var selectData = $.queryService.jdbcTemplate.queryForList(selectSql);
        if (selectData.length > 0) {
          var rateItemList2 = common.arrayList();
          for (var i = 0; i < selectData.length; i++) {
            if (!common.isNullOrEmpty(selectData[i].rate_item)) {
              rateItemList2.add(selectData[i].rate_item)
            }
          }
          if (rateItemList2.length > 0) {
            var list1 = $.queryService.select("tm_abnormal_event_cost_query").eq("event__shipment_no", key).in("rate_item", rateItemList2).orderBy("rate_item", 'DESC').findAll();
            list.addAll(list1)
          }
        }
      }
    }

    for (var i = 0; i < list.length; i++) {
      if (!abnormalCodeMap[list[i].event__code]) {
        list[i].is_choice = '0'
      }else {
        list[i].is_choice = '1'
      }
    }

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'rate_item_repeat_data',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'abnormal_event_logistics_approve_panel.showDialog',
        'rawEventData': 'data'
    }))

    var dataMap = common.hashMap();
    dataMap.put("pass", null);
    dataMap.put("opinion", null);
    var map1 = {
        'name': 'log_approve_data',
        'value': dataMap
    };
    response.appendData(map1);
    response.appendCode('dataset');
}

/**
* 异常管理--》物流审批（仅仅只有审批操作）
* 描述: 1、仅可在状态为已提交、处理阶段为物流、操作用户为物流角色操作;
        2、多选异常,点击按钮;弹窗操作;
        3、弹窗字段为: 是否通过、审批意见(是否通过为否时，必填)、单证/关务审批人(下一阶段为单证关务时必填)、采购审批人(下一阶段为采购时必填)；
* @param $
* @auth hss 20241025
*/
actions.abnormal_event_logistics_approve_panel_submit = function($, namespace, request, response) {
    logger.info("===================开始执行物流审批=======================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.aux.rows;
    var aux = actionData.aux.log_approve_data;//获取弹出框数据
    logmsg("===rows================="+common.toJson(rows))
    logmsg("===aux================="+common.toJson(aux))

    if (common.isNullOrEmpty(aux)||common.isNullOrEmpty(aux.pass)) {
      throw '是否通过: 必填'
    }
    var userName = $.userName;//当前登录用户
    var abnormal_record_list=common.arrayList()
    var processing_stage=rows[0].processing_stage
    rows.forEach(function(row){
        var customsMap = common.hashMap();
        if(row.processing_stage!=processing_stage){
            throw row.code+'处理阶段'+row.processing_stage_label+'不一致,不能全选处理'
        }
        //判断审批人是否和指定的一致
        if(row.logistics_approver_user_name!=userName){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.approve_consistent")
        }
        var count=$.queryService.select("tm_abnormal_event_query").eq("id",row.id).ne("processing_stage",'TRINA.LOG_AUDIT').count()
        if(count>=1){
            throw '勾选的数据已被更新,请刷新页面重新操作'
        }
        logger.info("=====row.shipment======"+aux.pass)
       if(aux.pass=="Reject"){
             customsMap.put("status","LogisticsReject");//状态-物流驳回
             customsMap.put("processing_stage","TRINA.SER_AUDIT");//处理阶段-承运商
        }else if(aux.pass=="Correction"){
             customsMap.put("status","ProcessingReject");//状态-处理中
             customsMap.put("processing_stage","TRINA.SER_AUDIT");//处理阶段-承运商

        }else if(aux.pass=="Pass"){//如果物流认同异常，并认同整改意见，则表示全部通过
            //查询是否有费用信息,如果不存在费用则直接关闭、处理阶段变成已完成
            var dates = $.queryService.select("tm_abnormal_event_cost").eq("abnormal_event_id", row.id).findAll();
            if(dates.size()==0){
                customsMap.put("status","Closed");
                customsMap.put("processing_stage","TRINA.SH_FIN_APPROVED");
            }else{
             //在系统参数管理表中，查询单证/关无费用是否存在。
               var totleBill=0;
                dates.forEach(function(bill){
                    var billCount = $.queryService.select("md_base_data").eq("query_type", "expense_details").eq("des",bill.rate_item)
                                           .eq("execute_bu",row.execute_bu).count();
                    totleBill =totleBill+billCount;
                });
                //存在费用则，状态变成处理中，阶段是否看费用是否包含单证/关务费用，
                if(totleBill>0){
                    /*if(common.isNullOrEmpty(aux.approveruser)){
                        throw "该异常包含单证/关务费用,请选择单证/关务审批人"
                    }*/
                    customsMap.put("status","Processing");
                    customsMap.put("processing_stage","TRINA.CUSTOMOS_AUDIT");
                    customsMap.put("customs_approver_user_name",aux.approveruser_gid);//单证、关务用户
                    customsMap.put("customs_approver_name",aux.approveruser);//单证、关务姓名
                }else{
                    /*if(common.isNullOrEmpty(aux.purchaseuser)){
                        throw "该异常存在费用,请选择采购审批人"
                    }*/
                    customsMap.put("status","Processing");
                    customsMap.put("processing_stage","TRINA.PUR_AUDIT");
                    customsMap.put("purchase_approver_user_name",aux.purchaseuser_gid);//采购用户
                    customsMap.put("purchase_approver_name",aux.purchaseuser);//采购姓名
                }
           }
        }

        customsMap.put("logistics_approver_time",$.now());//物流审批时间
        customsMap.put("logistics_approver_opinion",aux.opinion);//物流审批意见
      $.queryService.createUpdate("tm_abnormal_event").set(customsMap).eq("id", row.id).update();
        var abnormal_record_map=common.hashMap()
        abnormal_record_map.put("abnormal_event_id",row.id)
        abnormal_record_map.put("abnormal_code",row.code)
        abnormal_record_map.put("status",aux.pass=="Pass"?"TRINA.SH_LOG_APPROVED":"TRINA.SH_LOG_REJECT")
        abnormal_record_map.put("stage1","TRINA.LOG_AUDIT")
        abnormal_record_map.put("stage2",customsMap.get("processing_stage"))
        abnormal_record_map.put("audit_user",$.userName)
        abnormal_record_map.put("audit_date",common.now())
        abnormal_record_map.put("execute_bu",row.execute_bu)
        abnormal_record_map.put("remark",aux.opinion)
        abnormal_record_map.put("shipment_no",row.shipment_no)
        abnormal_record_map.put("order_base_no",row.order_base_no)
        abnormal_record_map.put("bl_no",row.bl_no)
        abnormal_record_list.add(abnormal_record_map)
    });
    if(abnormal_record_list.size()>0){
        $.queryService.batchInsert("tm_abnormal_log",abnormal_record_list);
    }
    if(aux.pass!="Pass"){
        //需要给承运商发驳回邮件
        common.reject_tm_carrier_email($,rows)
    }
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")

}

//异常管理-单证关务审批打开panel
actions.abnormal_event_customs_approver_open = function($, namespace, request, response) {
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    logmsg("===rows================="+common.toJson(rows))
    var list = common.arrayList();

    var abnormalEventIdList = common.arrayList();

    var abnormalCodeMap = common.hashMap();
    for (var i = 0; i < rows.length; i++) {
      abnormalEventIdList.add(rows[i].id);
      abnormalCodeMap.put(rows[i].code, 1);
    }

    if (abnormalEventIdList.length > 0) {
      var selectAbnormalCostLineList = $.queryService.select("tm_abnormal_event_cost_query").in("abnormal_event_id", abnormalEventIdList).findAll();
      logmsg("===selectAbnormalCostLineList================="+common.toJson(selectAbnormalCostLineList))
      var rateItemMapByBlNo = common.hashMap();//国际看提单
      var rateItemMapByBsNo = common.hashMap();//国内看运单
      for (var i = 0; i < selectAbnormalCostLineList.length; i++) {
        var bl_no = selectAbnormalCostLineList[i].event__bl_no;
        var shipment_no = selectAbnormalCostLineList[i].event__shipment_no;
        var order_type = selectAbnormalCostLineList[i].event__order_type;
        var rate_item = selectAbnormalCostLineList[i].rate_item;
        var abnormal_event_id = selectAbnormalCostLineList[i].abnormal_event_id;

        if (!common.isNullOrEmpty(order_type) && order_type.toString().indexOf("国际") >= 0) {
          if (!common.isNullOrEmpty(bl_no) && !common.isNullOrEmpty(rate_item)) {
            if (!rateItemMapByBlNo[bl_no]) {
              var rateItemList = common.arrayList();
              var selectEventIdList = common.arrayList();
              rateItemList.add(rate_item);
              selectEventIdList.add(abnormal_event_id)
              var map = common.hashMap();
              map.put("rateItemList", rateItemList);
              map.put("selectEventIdList", selectEventIdList);
              rateItemMapByBlNo.put(bl_no, map);
            }else {
              rateItemMapByBlNo.get(bl_no).get("rateItemList").add(rate_item);
              rateItemMapByBlNo.get(bl_no).get("selectEventIdList").add(abnormal_event_id);
            }
          }
        }else {
          if (!common.isNullOrEmpty(shipment_no) && !common.isNullOrEmpty(rate_item)) {
            if (!rateItemMapByBsNo[shipment_no]) {
              var rateItemList = common.arrayList();
              var selectEventIdList = common.arrayList();
              rateItemList.add(rate_item);
              selectEventIdList.add(abnormal_event_id)
              var map = common.hashMap();
              map.put("rateItemList", rateItemList);
              map.put("selectEventIdList", selectEventIdList);
              rateItemMapByBsNo.put(shipment_no, map);
            }else {
              rateItemMapByBsNo.get(shipment_no).get("rateItemList").add(rate_item);
              rateItemMapByBsNo.get(shipment_no).get("selectEventIdList").add(abnormal_event_id);
            }
          }
        }
      }
    }
    logmsg("===rateItemMapByBlNo================="+common.toJson(rateItemMapByBlNo))

    for (var key in rateItemMapByBlNo) {
      logmsg("===key================="+key);
      var rateItemList = rateItemMapByBlNo.get(key).get("rateItemList")
      var selectEventIdList = rateItemMapByBlNo.get(key).get("selectEventIdList")
      logmsg("===rateItemList================="+common.toJson(rateItemList))
      if (!common.isNullOrEmpty(rateItemList) && rateItemList.length > 0) {
        var selectSql = "select a.rate_item from tri_tm_abnormal_event_cost a left join tri_tm_abnormal_event b on a.abnormal_event_id = b.id where b.bl_no = '"+ key +"' and a.rate_item in "+rateItemList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','")+" group by a.rate_item having count(1) > 1"
        logmsg("===selectSql================="+selectSql);
        var selectData = $.queryService.jdbcTemplate.queryForList(selectSql);
        if (selectData.length > 0) {
          var rateItemList2 = common.arrayList();
          for (var i = 0; i < selectData.length; i++) {
            if (!common.isNullOrEmpty(selectData[i].rate_item)) {
              rateItemList2.add(selectData[i].rate_item)
            }
          }
          if (rateItemList2.length > 0) {
            var list1 = $.queryService.select("tm_abnormal_event_cost_query").eq("event__bl_no", key).in("rate_item", rateItemList2).orderBy("rate_item", 'DESC').findAll();
            list.addAll(list1)
          }
        }
      }
    }

    for (var key in rateItemMapByBsNo) {
      logmsg("===key================="+key);
      var rateItemList = rateItemMapByBsNo.get(key).get("rateItemList")
      var selectEventIdList = rateItemMapByBsNo.get(key).get("selectEventIdList")
      logmsg("===rateItemList================="+common.toJson(rateItemList))
      if (!common.isNullOrEmpty(rateItemList) && rateItemList.length > 0) {
        var selectSql = "select a.rate_item from tri_tm_abnormal_event_cost a left join tri_tm_abnormal_event b on a.abnormal_event_id = b.id where b.shipment_no = '"+ key +"' and a.rate_item in "+rateItemList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','")+" group by a.rate_item having count(1) > 1"
        logmsg("===selectSql================="+selectSql);
        var selectData = $.queryService.jdbcTemplate.queryForList(selectSql);
        if (selectData.length > 0) {
          var rateItemList2 = common.arrayList();
          for (var i = 0; i < selectData.length; i++) {
            if (!common.isNullOrEmpty(selectData[i].rate_item)) {
              rateItemList2.add(selectData[i].rate_item)
            }
          }
          if (rateItemList2.length > 0) {
            var list1 = $.queryService.select("tm_abnormal_event_cost_query").eq("event__shipment_no", key).in("rate_item", rateItemList2).orderBy("rate_item", 'DESC').findAll();
            list.addAll(list1)
          }
        }
      }
    }

    for (var i = 0; i < list.length; i++) {
      if (!abnormalCodeMap[list[i].event__code]) {
        list[i].is_choice = '0'
      }else {
        list[i].is_choice = '1'
      }
    }

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'rate_item_repeat_data',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'abnormal_event_customs_approve_panel.showDialog',
        'rawEventData': 'data'
    }))

    var dataMap = common.hashMap();
    dataMap.put("pass", null);
    dataMap.put("opinion", null);
    var map1 = {
        'name': 'customs_approve_data',
        'value': dataMap
    };
    response.appendData(map1);
    response.appendCode('dataset');
}

//异常管理-采购交付审批打开panel
actions.abnormal_event_purchase_approver_open = function($, namespace, request, response) {
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    logmsg("===rows================="+common.toJson(rows))
    var list = common.arrayList();

    var abnormalEventIdList = common.arrayList();

    var abnormalCodeMap = common.hashMap();
    for (var i = 0; i < rows.length; i++) {
      abnormalEventIdList.add(rows[i].id);
      abnormalCodeMap.put(rows[i].code, 1);
    }

    if (abnormalEventIdList.length > 0) {
      var selectAbnormalCostLineList = $.queryService.select("tm_abnormal_event_cost_query").in("abnormal_event_id", abnormalEventIdList).findAll();
      logmsg("===selectAbnormalCostLineList================="+common.toJson(selectAbnormalCostLineList))
      var rateItemMapByBlNo = common.hashMap();//国际看提单
      var rateItemMapByBsNo = common.hashMap();//国内看运单
      for (var i = 0; i < selectAbnormalCostLineList.length; i++) {
        var bl_no = selectAbnormalCostLineList[i].event__bl_no;
        var shipment_no = selectAbnormalCostLineList[i].event__shipment_no;
        var order_type = selectAbnormalCostLineList[i].event__order_type;
        var rate_item = selectAbnormalCostLineList[i].rate_item;
        var abnormal_event_id = selectAbnormalCostLineList[i].abnormal_event_id;

    		if (!common.isNullOrEmpty(order_type) && order_type.toString().indexOf("国际") >= 0) {
          if (!common.isNullOrEmpty(bl_no) && !common.isNullOrEmpty(rate_item)) {
            if (!rateItemMapByBlNo[bl_no]) {
              var rateItemList = common.arrayList();
              var selectEventIdList = common.arrayList();
              rateItemList.add(rate_item);
              selectEventIdList.add(abnormal_event_id)
              var map = common.hashMap();
              map.put("rateItemList", rateItemList);
              map.put("selectEventIdList", selectEventIdList);
              rateItemMapByBlNo.put(bl_no, map);
            }else {
              rateItemMapByBlNo.get(bl_no).get("rateItemList").add(rate_item);
              rateItemMapByBlNo.get(bl_no).get("selectEventIdList").add(abnormal_event_id);
            }
          }
    		}else {
          if (!common.isNullOrEmpty(shipment_no) && !common.isNullOrEmpty(rate_item)) {
            if (!rateItemMapByBsNo[shipment_no]) {
              var rateItemList = common.arrayList();
              var selectEventIdList = common.arrayList();
              rateItemList.add(rate_item);
              selectEventIdList.add(abnormal_event_id)
              var map = common.hashMap();
              map.put("rateItemList", rateItemList);
              map.put("selectEventIdList", selectEventIdList);
              rateItemMapByBsNo.put(shipment_no, map);
            }else {
              rateItemMapByBsNo.get(shipment_no).get("rateItemList").add(rate_item);
              rateItemMapByBsNo.get(shipment_no).get("selectEventIdList").add(abnormal_event_id);
            }
          }
        }
      }
    }
    logmsg("===rateItemMapByBlNo================="+common.toJson(rateItemMapByBlNo))

    for (var key in rateItemMapByBlNo) {
      logmsg("===key================="+key);
      var rateItemList = rateItemMapByBlNo.get(key).get("rateItemList")
      var selectEventIdList = rateItemMapByBlNo.get(key).get("selectEventIdList")
      logmsg("===rateItemList================="+common.toJson(rateItemList))
      if (!common.isNullOrEmpty(rateItemList) && rateItemList.length > 0) {
        var selectSql = "select a.rate_item from tri_tm_abnormal_event_cost a left join tri_tm_abnormal_event b on a.abnormal_event_id = b.id where b.bl_no = '"+ key +"' and a.rate_item in "+rateItemList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','")+" group by a.rate_item having count(1) > 1"
        logmsg("===selectSql================="+selectSql);
        var selectData = $.queryService.jdbcTemplate.queryForList(selectSql);
        if (selectData.length > 0) {
          var rateItemList2 = common.arrayList();
          for (var i = 0; i < selectData.length; i++) {
            if (!common.isNullOrEmpty(selectData[i].rate_item)) {
              rateItemList2.add(selectData[i].rate_item)
            }
          }
          if (rateItemList2.length > 0) {
            var list1 = $.queryService.select("tm_abnormal_event_cost_query").eq("event__bl_no", key).in("rate_item", rateItemList2).orderBy("rate_item", 'DESC').findAll();
            list.addAll(list1)
          }
        }
      }
    }

    for (var key in rateItemMapByBsNo) {
      logmsg("===key================="+key);
      var rateItemList = rateItemMapByBsNo.get(key).get("rateItemList")
      var selectEventIdList = rateItemMapByBsNo.get(key).get("selectEventIdList")
      logmsg("===rateItemList================="+common.toJson(rateItemList))
      if (!common.isNullOrEmpty(rateItemList) && rateItemList.length > 0) {
        var selectSql = "select a.rate_item from tri_tm_abnormal_event_cost a left join tri_tm_abnormal_event b on a.abnormal_event_id = b.id where b.shipment_no = '"+ key +"' and a.rate_item in "+rateItemList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','")+" group by a.rate_item having count(1) > 1"
        logmsg("===selectSql================="+selectSql);
        var selectData = $.queryService.jdbcTemplate.queryForList(selectSql);
        if (selectData.length > 0) {
          var rateItemList2 = common.arrayList();
          for (var i = 0; i < selectData.length; i++) {
            if (!common.isNullOrEmpty(selectData[i].rate_item)) {
              rateItemList2.add(selectData[i].rate_item)
            }
          }
          if (rateItemList2.length > 0) {
            var list1 = $.queryService.select("tm_abnormal_event_cost_query").eq("event__shipment_no", key).in("rate_item", rateItemList2).orderBy("rate_item", 'DESC').findAll();
            list.addAll(list1)
          }
        }
      }
    }

    for (var i = 0; i < list.length; i++) {
      if (!abnormalCodeMap[list[i].event__code]) {
        list[i].is_choice = '0'
      }else {
        list[i].is_choice = '1'
      }
    }

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'rate_item_repeat_data',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'abnormal_event_purchase_approve_panel.showDialog',
        'rawEventData': 'data'
    }))

    var dataMap = common.hashMap();
    dataMap.put("pass", null);
    dataMap.put("opinion", null);
    var map1 = {
        'name': 'purchase_approve_data',
        'value': dataMap
    };
    response.appendData(map1);
    response.appendCode('dataset');
}

//异常管理-承运商提交打开panel
actions.abnormal_event_carrier_submit_open = function($, namespace, request, response) {
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    logmsg("===rows================="+common.toJson(rows))
    var list = common.arrayList();

    var abnormalEventIdList = common.arrayList();

    var abnormalCodeMap = common.hashMap();
    for (var i = 0; i < rows.length; i++) {
      abnormalEventIdList.add(rows[i].id);
      abnormalCodeMap.put(rows[i].code, 1);
    }

    if (abnormalEventIdList.length > 0) {
      var selectAbnormalCostLineList = $.queryService.select("tm_abnormal_event_cost_query").in("abnormal_event_id", abnormalEventIdList).findAll();
      logmsg("===selectAbnormalCostLineList================="+common.toJson(selectAbnormalCostLineList))
      var rateItemMapByBlNo = common.hashMap();//国际看提单
      var rateItemMapByBsNo = common.hashMap();//国内看运单
      for (var i = 0; i < selectAbnormalCostLineList.length; i++) {
        var bl_no = selectAbnormalCostLineList[i].event__bl_no;
        var shipment_no = selectAbnormalCostLineList[i].event__shipment_no;
        var order_type = selectAbnormalCostLineList[i].event__order_type;
        var rate_item = selectAbnormalCostLineList[i].rate_item;
        var abnormal_event_id = selectAbnormalCostLineList[i].abnormal_event_id;

        if (!common.isNullOrEmpty(order_type) && order_type.toString().indexOf("国际") >= 0) {
          if (!common.isNullOrEmpty(bl_no) && !common.isNullOrEmpty(rate_item)) {
            if (!rateItemMapByBlNo[bl_no]) {
              var rateItemList = common.arrayList();
              var selectEventIdList = common.arrayList();
              rateItemList.add(rate_item);
              selectEventIdList.add(abnormal_event_id)
              var map = common.hashMap();
              map.put("rateItemList", rateItemList);
              map.put("selectEventIdList", selectEventIdList);
              rateItemMapByBlNo.put(bl_no, map);
            }else {
              rateItemMapByBlNo.get(bl_no).get("rateItemList").add(rate_item);
              rateItemMapByBlNo.get(bl_no).get("selectEventIdList").add(abnormal_event_id);
            }
          }
        }else {
          if (!common.isNullOrEmpty(shipment_no) && !common.isNullOrEmpty(rate_item)) {
            if (!rateItemMapByBsNo[shipment_no]) {
              var rateItemList = common.arrayList();
              var selectEventIdList = common.arrayList();
              rateItemList.add(rate_item);
              selectEventIdList.add(abnormal_event_id)
              var map = common.hashMap();
              map.put("rateItemList", rateItemList);
              map.put("selectEventIdList", selectEventIdList);
              rateItemMapByBsNo.put(shipment_no, map);
            }else {
              rateItemMapByBsNo.get(shipment_no).get("rateItemList").add(rate_item);
              rateItemMapByBsNo.get(shipment_no).get("selectEventIdList").add(abnormal_event_id);
            }
          }
        }
      }
    }
    logmsg("===rateItemMapByBlNo================="+common.toJson(rateItemMapByBlNo))

    for (var key in rateItemMapByBlNo) {
      logmsg("===key================="+key);
      var rateItemList = rateItemMapByBlNo.get(key).get("rateItemList")
      var selectEventIdList = rateItemMapByBlNo.get(key).get("selectEventIdList")
      logmsg("===rateItemList================="+common.toJson(rateItemList))
      if (!common.isNullOrEmpty(rateItemList) && rateItemList.length > 0) {
        var selectSql = "select a.rate_item from tri_tm_abnormal_event_cost a left join tri_tm_abnormal_event b on a.abnormal_event_id = b.id where b.bl_no = '"+ key +"' and a.rate_item in "+rateItemList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','")+" group by a.rate_item having count(1) > 1"
        logmsg("===selectSql================="+selectSql);
        var selectData = $.queryService.jdbcTemplate.queryForList(selectSql);
        if (selectData.length > 0) {
          var rateItemList2 = common.arrayList();
          for (var i = 0; i < selectData.length; i++) {
            if (!common.isNullOrEmpty(selectData[i].rate_item)) {
              rateItemList2.add(selectData[i].rate_item)
            }
          }
          if (rateItemList2.length > 0) {
            var list1 = $.queryService.select("tm_abnormal_event_cost_query").eq("event__bl_no", key).in("rate_item", rateItemList2).orderBy("rate_item", 'DESC').findAll();
            list.addAll(list1)
          }
        }
      }
    }

    for (var key in rateItemMapByBsNo) {
      logmsg("===key================="+key);
      var rateItemList = rateItemMapByBsNo.get(key).get("rateItemList")
      var selectEventIdList = rateItemMapByBsNo.get(key).get("selectEventIdList")
      logmsg("===rateItemList================="+common.toJson(rateItemList))
      if (!common.isNullOrEmpty(rateItemList) && rateItemList.length > 0) {
        var selectSql = "select a.rate_item from tri_tm_abnormal_event_cost a left join tri_tm_abnormal_event b on a.abnormal_event_id = b.id where b.shipment_no = '"+ key +"' and a.rate_item in "+rateItemList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','")+" group by a.rate_item having count(1) > 1"
        logmsg("===selectSql================="+selectSql);
        var selectData = $.queryService.jdbcTemplate.queryForList(selectSql);
        if (selectData.length > 0) {
          var rateItemList2 = common.arrayList();
          for (var i = 0; i < selectData.length; i++) {
            if (!common.isNullOrEmpty(selectData[i].rate_item)) {
              rateItemList2.add(selectData[i].rate_item)
            }
          }
          if (rateItemList2.length > 0) {
            var list1 = $.queryService.select("tm_abnormal_event_cost_query").eq("event__shipment_no", key).in("rate_item", rateItemList2).orderBy("rate_item", 'DESC').findAll();
            list.addAll(list1)
          }
        }
      }
    }

    logmsg("===abnormalCodeMap================="+common.toJson(abnormalCodeMap))
    for (var i = 0; i < list.length; i++) {
      logmsg("===list[i].event__code================="+list[i].event__code);
      if (!abnormalCodeMap[list[i].event__code]) {
        list[i].is_choice = '0'
      }else {
        list[i].is_choice = '1'
      }
    }

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'rate_item_repeat_data',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'abnormal_event_carrier_approve_panel.showDialog',
        'rawEventData': 'data'
    }))
}

//异常管理-物流提交打开panel
actions.abnormal_event_logistics_submit_open = function($, namespace, request, response) {
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    logmsg("===rows================="+common.toJson(rows))
    var list = common.arrayList();

    var abnormalEventIdList = common.arrayList();

    var abnormalCodeMap = common.hashMap();
    for (var i = 0; i < rows.length; i++) {
      abnormalEventIdList.add(rows[i].id);
      abnormalCodeMap.put(rows[i].code, 1);
    }

    if (abnormalEventIdList.length > 0) {
      var selectAbnormalCostLineList = $.queryService.select("tm_abnormal_event_cost_query").in("abnormal_event_id", abnormalEventIdList).findAll();
      logmsg("===selectAbnormalCostLineList================="+common.toJson(selectAbnormalCostLineList))
      var rateItemMapByBlNo = common.hashMap();//国际看提单
      var rateItemMapByBsNo = common.hashMap();//国内看运单
      for (var i = 0; i < selectAbnormalCostLineList.length; i++) {
        var bl_no = selectAbnormalCostLineList[i].event__bl_no;
        var shipment_no = selectAbnormalCostLineList[i].event__shipment_no;
        var order_type = selectAbnormalCostLineList[i].event__order_type;
        var rate_item = selectAbnormalCostLineList[i].rate_item;
        var abnormal_event_id = selectAbnormalCostLineList[i].abnormal_event_id;

        if (!common.isNullOrEmpty(order_type) && order_type.toString().indexOf("国际") >= 0) {
          if (!common.isNullOrEmpty(bl_no) && !common.isNullOrEmpty(rate_item)) {
            if (!rateItemMapByBlNo[bl_no]) {
              var rateItemList = common.arrayList();
              var selectEventIdList = common.arrayList();
              rateItemList.add(rate_item);
              selectEventIdList.add(abnormal_event_id)
              var map = common.hashMap();
              map.put("rateItemList", rateItemList);
              map.put("selectEventIdList", selectEventIdList);
              rateItemMapByBlNo.put(bl_no, map);
            }else {
              rateItemMapByBlNo.get(bl_no).get("rateItemList").add(rate_item);
              rateItemMapByBlNo.get(bl_no).get("selectEventIdList").add(abnormal_event_id);
            }
          }
        }else {
          if (!common.isNullOrEmpty(shipment_no) && !common.isNullOrEmpty(rate_item)) {
            if (!rateItemMapByBsNo[shipment_no]) {
              var rateItemList = common.arrayList();
              var selectEventIdList = common.arrayList();
              rateItemList.add(rate_item);
              selectEventIdList.add(abnormal_event_id)
              var map = common.hashMap();
              map.put("rateItemList", rateItemList);
              map.put("selectEventIdList", selectEventIdList);
              rateItemMapByBsNo.put(shipment_no, map);
            }else {
              rateItemMapByBsNo.get(shipment_no).get("rateItemList").add(rate_item);
              rateItemMapByBsNo.get(shipment_no).get("selectEventIdList").add(abnormal_event_id);
            }
          }
        }
      }
    }
    logmsg("===rateItemMapByBlNo================="+common.toJson(rateItemMapByBlNo))

    for (var key in rateItemMapByBlNo) {
      logmsg("===key================="+key);
      var rateItemList = rateItemMapByBlNo.get(key).get("rateItemList")
      var selectEventIdList = rateItemMapByBlNo.get(key).get("selectEventIdList")
      logmsg("===rateItemList================="+common.toJson(rateItemList))
      if (!common.isNullOrEmpty(rateItemList) && rateItemList.length > 0) {
        var selectSql = "select a.rate_item from tri_tm_abnormal_event_cost a left join tri_tm_abnormal_event b on a.abnormal_event_id = b.id where b.bl_no = '"+ key +"' and a.rate_item in "+rateItemList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','")+" group by a.rate_item having count(1) > 1"
        logmsg("===selectSql================="+selectSql);
        var selectData = $.queryService.jdbcTemplate.queryForList(selectSql);
        if (selectData.length > 0) {
          var rateItemList2 = common.arrayList();
          for (var i = 0; i < selectData.length; i++) {
            if (!common.isNullOrEmpty(selectData[i].rate_item)) {
              rateItemList2.add(selectData[i].rate_item)
            }
          }
          if (rateItemList2.length > 0) {
            var list1 = $.queryService.select("tm_abnormal_event_cost_query").eq("event__bl_no", key).in("rate_item", rateItemList2).orderBy("rate_item", 'DESC').findAll();
            list.addAll(list1)
          }
        }
      }
    }

    for (var key in rateItemMapByBsNo) {
      logmsg("===key================="+key);
      var rateItemList = rateItemMapByBsNo.get(key).get("rateItemList")
      var selectEventIdList = rateItemMapByBsNo.get(key).get("selectEventIdList")
      logmsg("===rateItemList================="+common.toJson(rateItemList))
      if (!common.isNullOrEmpty(rateItemList) && rateItemList.length > 0) {
        var selectSql = "select a.rate_item from tri_tm_abnormal_event_cost a left join tri_tm_abnormal_event b on a.abnormal_event_id = b.id where b.shipment_no = '"+ key +"' and a.rate_item in "+rateItemList.toString().replace("[","('").replace("]","')").replaceAll(", ", "','")+" group by a.rate_item having count(1) > 1"
        logmsg("===selectSql================="+selectSql);
        var selectData = $.queryService.jdbcTemplate.queryForList(selectSql);
        if (selectData.length > 0) {
          var rateItemList2 = common.arrayList();
          for (var i = 0; i < selectData.length; i++) {
            if (!common.isNullOrEmpty(selectData[i].rate_item)) {
              rateItemList2.add(selectData[i].rate_item)
            }
          }
          if (rateItemList2.length > 0) {
            var list1 = $.queryService.select("tm_abnormal_event_cost_query").eq("event__shipment_no", key).in("rate_item", rateItemList2).orderBy("rate_item", 'DESC').findAll();
            list.addAll(list1)
          }
        }
      }
    }

    for (var i = 0; i < list.length; i++) {
      if (!abnormalCodeMap[list[i].event__code]) {
        list[i].is_choice = '0'
      }else {
        list[i].is_choice = '1'
      }
    }

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'rate_item_repeat_data',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'abnormal_event_logistics_submit_pnael.showDialog',
        'rawEventData': 'data'
    }))

    var dataMap = common.hashMap();
    dataMap.put("approveruser", null);
    var map1 = {
        'name': 'log_submit_approve_data',
        'value': dataMap
    };
    response.appendData(map1);
    response.appendCode('dataset');
}


/**
* 异常管理--》提交按钮(承运商使用)
* 描述: 1、仅可在新建、三个驳回状态阶段操作;
            1.1、新建时承运商操作，异常状态更新为[已提交]，处理阶段更新为[物流];
            1.3、驳回时操作，若处理阶段更新为[物流]，则状态更新为[已提交]；若处理阶段为非物流，则状态更新为[处理中];
        2、仅可异常发起人操作;
        3、若操作时异常状态为驳回,则处理阶段的值需要更正为驳回人所在阶段；
        4、物流审批人则是订单或运单创建人
* @param $
* @auth hss 20241024
*/
actions.abnormal_event_carrier_approve_panel_submit = function($, namespace, request, response) {
    logger.info("===================开始执行提交按钮========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    // var rows = actionData.selectedRows;
    var rows = actionData.aux.rows;
    var userName = $.userName;//当前登录用户
    logger.info("=====选择的条数为======"+common.toJson(rows))
    //===循环处理提交记录====
    var abnormal_record_list=common.arrayList()
    var processing_stage=rows[0].processing_stage
    rows.forEach(function(row){
        var map=common.hashMap();
        if(row.processing_stage!=processing_stage){
            throw row.code+'处理阶段'+row.processing_stage_label+'不一致,不能全选处理'
        }
        //判断当前用户是否与创建用户一致
        if(row.insert_user!=userName){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_event_carrier_submit.carrier_submit")
        }

        var count=$.queryService.select("tm_abnormal_event_query").eq("id",row.id).ne("processing_stage",'TRINA.SER_AUDIT').count()
        if(count>=1){
            throw '勾选的数据已被更新,请刷新页面重新操作'
        }

        //===新建时承运商操作或者物流驳回，异常状态更新为[已提交]，处理阶段更新为[物流];
        if((row.processing_stage=="TRINA.SER_AUDIT" && row.status=="New") || row.status=="LogisticsReject" || row.status=="FINReject"){
            map.put("status","Submitted");//异常状态-已提交
            map.put("processing_stage","TRINA.LOG_AUDIT");//处理阶段

            if(row.execute_bu=='TBU' || row.execute_bu=='CMBU'){
                var totleBill=0;
                var dates = $.queryService.select("tm_abnormal_event_cost").eq("abnormal_event_id", row.id).findAll();
                dates.forEach(function(bill){
                    var billCount = $.queryService.select("md_base_data").eq("query_type", "expense_details").eq("des",bill.rate_item)
                        .eq("execute_bu",row.execute_bu).count();
                    totleBill =totleBill+billCount;
                });
                //存在费用则，状态变成处理中，阶段是否看费用是否包含单证/关务费用，
                if(totleBill>0){
                    map.put("status","Processing");
                    map.put("processing_stage","TRINA.CUSTOMOS_AUDIT");
                }
            }

        }


        if(row.status=="CustomsReject"){
            //单证/关务驳回
            map.put("status","Processing");//异常状态-处理中
            map.put("processing_stage","TRINA.CUSTOMOS_AUDIT");//处理阶段
        }

        if(row.status=="PurchaseReject"){
            //采购驳回
            map.put("status","Processing");//异常状态-处理中
            map.put("processing_stage","TRINA.PUR_AUDIT");//处理阶段
        }
         //获取运单、订单用户信息；查询用户
         logger.info("=====row.original_insert_user======"+row.original_insert_user)
         var approverName = row.original_insert_user;
         var userDate = $.queryService.select("user").eq("user_gid", approverName).find();
         if(userDate!=null && (row.logistics_approver_name==null || row.logistics_approver_name=="")){
             map.put("logistics_approver_user_name",approverName);//物流审批人--运单创建人
             map.put("logistics_approver_name",userDate.common_name);//物流审批人姓名
         }
        map.put("serv_approver_user_name",$.queryService.select("user").eq("user_gid",  $.userName).find().common_name);//承运商审批人
        map.put("serv_approver_time",common.now());//承运商审批时间
        if(map.size !== 0){
            $.queryService.createUpdate("tm_abnormal_event").set(map).eq("id", row.id).update();
        }
        var abnormal_record_map=common.hashMap()
        abnormal_record_map.put("abnormal_event_id",row.id)
        abnormal_record_map.put("abnormal_code",row.code)
        abnormal_record_map.put("status","TRINA.SH_SERV_APPROVED")
        abnormal_record_map.put("stage1","TRINA.SER_AUDIT")
        abnormal_record_map.put("stage2",map.get("processing_stage"))
        abnormal_record_map.put("audit_user",$.userName)
        abnormal_record_map.put("audit_date",common.now())
        abnormal_record_map.put("execute_bu",row.execute_bu)
        abnormal_record_map.put("shipment_no",row.shipment_no)
        abnormal_record_map.put("order_base_no",row.order_base_no)
        abnormal_record_map.put("bl_no",row.bl_no)
        abnormal_record_list.add(abnormal_record_map)
    });
    if(abnormal_record_list.size()>0){
        $.queryService.batchInsert("tm_abnormal_log",abnormal_record_list);
    }
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")
}

/**
* 异常管理--》物流提交按钮（物流商使用，包含自动审批）
* 描述: 1、仅可在新建、三个驳回状态阶段操作;
            1.2、新建时物流操作，根据是否有费用审批，将状态更新为[处理中]或[已关闭]，处理阶段更新为[单证/关务]或[采购]或[处理完成];
            1.3、驳回时操作，若处理阶段更新为[物流]，则状态更新为[已提交]；若处理阶段为非物流，则状态更新为[处理中];
        2、仅可异常发起人操作;
        3、若操作时异常状态为驳回,则处理阶段的值需要更正为驳回人所在阶段；
* @param $
* @auth hss 20241024
*/
actions.abnormal_event_logistics_submit_pnael_submit = function($, namespace, request, response) {
    logger.info("===================开始执行物流商提交按钮========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    // var rows = actionData.selectedRows;
    // var aux = actionData.aux;//获取弹出框数据
    var rows = actionData.aux.rows;
    var aux = actionData.aux.log_submit_approve_data;//获取弹出框数据
    logmsg("===rows================="+common.toJson(rows))
    logmsg("===aux================="+common.toJson(aux))

    if (common.isNullOrEmpty(aux)||common.isNullOrEmpty(aux.approveruser)) {
      throw '单证/关务审批人，必填'
    }
    //===循环处理提交记录====
    var abnormal_record_list=common.arrayList()
    var processing_stage=rows[0].processing_stage
    rows.forEach(function(row){
        var userName = $.userName;//当前登录用户
        var map = common.hashMap();
        if(row.processing_stage!=processing_stage){
            throw row.code+'处理阶段'+row.processing_stage_label+'不一致,不能全选处理'
        }
        //判断当前用户是否与创建用户一致
        if(row.insert_user!=userName){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_event_carrier_submit.carrier_submit")
        }
        //获取运单、订单用户信息；查询用户
        logger.info("=====row.original_insert_user======"+row.original_insert_user)
        var approverName = row.original_insert_user;
        var userDate = $.queryService.select("user").eq("user_gid", approverName).find();
        if((row.logistics_approver_name=="" || row.logistics_approver_name==null) && userDate!=null){
             map.put("logistics_approver_user_name",approverName);//物流审批人--运单创建人
             map.put("logistics_approver_name",userDate.common_name);//物流审批人姓名
        }

        if(row.status=="New"){
            //===新建时物流操作，根据是否有费用审批 将状态更新为[处理中]或[已关闭];
             if(row.processing_stage=="TRINA.LOG_AUDIT"){
                 //查询是否有费用信息,如果不存在费用则直接关闭、处理阶段变成已完成
                var dates = $.queryService.select("tm_abnormal_event_cost").eq("abnormal_event_id", row.id).findAll();
                if(dates.size()==0){
                    customsMap.put("status","Closed");
                    customsMap.put("processing_stage","TRINA.SH_FIN_APPROVED");
                }else{
                    //在系统参数管理表中，查询单证/关无费用是否存在。
                    var totleBill=0;
                    dates.forEach(function(bill){
                        var billCount = $.queryService.select("md_base_data").eq("query_type", "expense_details").eq("des",bill.rate_item)
                                                .eq("execute_bu",row.execute_bu).count();
                        totleBill =totleBill+billCount;
                    });
                    logger.info("totleBill==="+totleBill)

                    //存在费用则，状态变成处理中，阶段是否看费用是否包含单证/关务费用，
                    if(totleBill>0){
                        map.put("status","Processing");
                        map.put("processing_stage","TRINA.CUSTOMOS_AUDIT");
                        map.put("customs_approver_user_name",aux.approveruser_gid);//单证、关务用户
                        map.put("customs_approver_name",aux.approveruser);//单证、关务姓名
                    }else{
                        map.put("status","Processing");
                        map.put("processing_stage","TRINA.PUR_AUDIT");
                        map.put("purchase_approver_user_name",aux.purchaseuser_gid);//采购用户
                        map.put("purchase_approver_name",aux.purchaseuser);//采购姓名
                    }
                }
            }
        }else{
            //非新建，驳回操作时候。
            if(row.status=="CustomsReject"){
                //单证/关务驳回
                map.put("status","Processing");//异常状态-处理中
                map.put("processing_stage","TRINA.CUSTOMOS_AUDIT");//处理阶段
            }

            if(row.status=="PurchaseReject"){
                //采购驳回
                map.put("status","Processing");//异常状态-处理中
                map.put("processing_stage","TRINA.PUR_AUDIT");//处理阶段
            }
        }

        map.put("logistics_approver_time",$.now());//物流审批时间
        //map.put("logistics_approver_opinion",aux.opinion);//物流审批意见
        $.queryService.createUpdate("tm_abnormal_event").set(map).eq("id", row.id).update();
        var abnormal_record_map=common.hashMap()
        abnormal_record_map.put("abnormal_event_id",row.id)
        abnormal_record_map.put("abnormal_code",row.code)
        abnormal_record_map.put("status","TRINA.SH_LOG_APPROVED")
        abnormal_record_map.put("stage1","TRINA.LOG_AUDIT")
        abnormal_record_map.put("stage2",map.get("processing_stage"))
        abnormal_record_map.put("audit_user",$.userName)
        abnormal_record_map.put("audit_date",common.now())
        abnormal_record_map.put("execute_bu",row.execute_bu)
        abnormal_record_map.put("remark",aux.opinion)
        abnormal_record_map.put("shipment_no",row.shipment_no)
        abnormal_record_map.put("order_base_no",row.order_base_no)
        abnormal_record_map.put("bl_no",row.bl_no)
        abnormal_record_list.add(abnormal_record_map)
    });
    if(abnormal_record_list.size()>0){
        $.queryService.batchInsert("tm_abnormal_log",abnormal_record_list);
    }
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")
}

/**
* 异常管理--》单证/关务审批
* 描述: 1、仅可在状态为处理中、处理阶段为单证/关务、操作用户为单证/关务角色操作；
        2、操作见[物流审批];
        3、驳回时, 处理阶段统一为[承运商];
* @param $
* @auth hss 20241025
*/
actions.abnormal_event_customs_approve_panel_submit = function($, namespace, request, response) {
    logger.info("===================开始执行单证/关务审批按钮========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    // var rows = actionData.selectedRows;
    // var aux = actionData.aux;//获取弹出框数据
    var rows = actionData.aux.rows;
    var aux = actionData.aux.customs_approve_data;//获取弹出框数据
    logmsg("===rows================="+common.toJson(rows))
    logmsg("===aux================="+common.toJson(aux))

    if (common.isNullOrEmpty(aux)||common.isNullOrEmpty(aux.pass)) {
      throw '是否同意: 必填'
    }
    var userName = $.userName;//当前登录用户
    //===循环处理提交记录====
    var abnormal_record_list=common.arrayList()
    var processing_stage=rows[0].processing_stage
    rows.forEach(function(row){
        var map = common.hashMap();
         //判断审批人是否和指定的一致
        /*if(row.customs_approver_user_name!=userName){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.approve_consistent")
        }*/
        if(row.processing_stage!=processing_stage){
            throw row.code+'处理阶段'+row.processing_stage_label+'不一致,不能全选处理'
        }
        var count=$.queryService.select("tm_abnormal_event_query").eq("id",row.id).ne("processing_stage",'TRINA.CUSTOMOS_AUDIT').count()
        if(count>=1){
            throw '勾选的数据已被更新,请刷新页面重新操作'
        }
        //查询用户信息，根据角色信息判断走那个流程
        var userDatas = $.queryService.select("tm_user_all_role_query").eq("user_gid", userName).findAll();
        var count=0
        userDatas.forEach(function (userData){
            if(userData.default_role_gid!='DEFAULT.ESBU_DOCUMENTS_CUSTOMS_AFFAIRS' && userData.grt__role_gid!='DEFAULT.ESBU_DOCUMENTS_CUSTOMS_AFFAIRS' &&
                userData.default_role_gid!='DEFAULT.TBU_DOCUMENTS_CUSTOMS_AFFAIRS' && userData.grt__role_gid!='DEFAULT.TBU_DOCUMENTS_CUSTOMS_AFFAIRS' &&
                userData.default_role_gid!='DEFAULT.DOCUMENTS_CUSTOMS_AFFAIRS' && userData.grt__role_gid!='DEFAULT.DOCUMENTS_CUSTOMS_AFFAIRS' &&
                userData.default_role_gid!='DEFAULT.CMBU_DOCUMENTS_CUSTOMS_AFFAIRS' && userData.grt__role_gid!='DEFAULT.CMBU_DOCUMENTS_CUSTOMS_AFFAIRS'
            ){
                count++
            }
        })
        if(count==userDatas.size()){
            throw '当前用户不是单证/关务角色,无法审批'
        }
        if(aux.pass=="Pass"){//审批通过
            map.put("status","Processing");//异常状态-处理中
            map.put("processing_stage","TRINA.PUR_AUDIT");//处理阶段-采购

        }else{
            //驳回操作
            map.put("processing_stage","TRINA.SER_AUDIT");
            map.put("status","CustomsReject");//异常状态-关务驳回
        }
         map.put("customs_approver_time",$.now());//关务审批时间
         map.put("customs_approver_name",userDatas[0].common_name);//关务审批人
         map.put("customs_approver_opinion",aux.opinion);//关务审批意见
        //更新操作信息
        if(row.purchase_approver_name==null ||  row.purchase_approver_name==""){
            map.put("purchase_approver_user_name",aux.purchaseuser_gid);//采购审批人--当前操作用户
            map.put("purchase_approver_name",aux.purchaseuser);//采购审批人姓名
        }
        $.queryService.createUpdate("tm_abnormal_event").set(map).eq("id", row.id).update();
        var abnormal_record_map=common.hashMap()
        abnormal_record_map.put("abnormal_event_id",row.id)
        abnormal_record_map.put("abnormal_code",row.code)
        abnormal_record_map.put("status",aux.pass=="Pass"?"TRINA.SH_CUSTOMOS_APPROVED":"TRINA.SH_CUSTOMOS_REJECT")
        abnormal_record_map.put("stage1","TRINA.CUSTOMOS_AUDIT")
        abnormal_record_map.put("stage2",map.get("processing_stage"))
        abnormal_record_map.put("audit_user",$.userName)
        abnormal_record_map.put("audit_date",common.now())
        abnormal_record_map.put("execute_bu",row.execute_bu)
        abnormal_record_map.put("remark",aux.opinion)
        abnormal_record_map.put("shipment_no",row.shipment_no)
        abnormal_record_map.put("order_base_no",row.order_base_no)
        abnormal_record_map.put("bl_no",row.bl_no)
        abnormal_record_list.add(abnormal_record_map)
    });
    if(abnormal_record_list.size()>0){
        $.queryService.batchInsert("tm_abnormal_log",abnormal_record_list);
    }
    if(aux.pass!="Pass"){
        //需要给承运商发驳回邮件
        common.reject_tm_carrier_email($,rows)
    }
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")
}

/**
* 异常管理--》采购审批
* 描述: 1、仅可在状态为处理中、处理阶段为采购、操作用户为采购角色操作;
        2、操作见[物流审批];
        3、驳回时, 处理阶段统一为[承运商];
* @param $
* @auth hss 20241025
*/
actions.abnormal_event_purchase_approve_panel_submit = function($, namespace, request, response) {
    logger.info("===================开始执行》采购审批按钮========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    // var rows = actionData.selectedRows;
    // var aux = actionData.aux;//获取弹出框数据

    var rows = actionData.aux.rows;
    var aux = actionData.aux.purchase_approve_data;//获取弹出框数据
    logmsg("===rows================="+common.toJson(rows))
    logmsg("===aux================="+common.toJson(aux))

    if (common.isNullOrEmpty(aux)||common.isNullOrEmpty(aux.pass)) {
      throw '是否同意: 必填'
    }else if (common.isNullOrEmpty(aux)||common.isNullOrEmpty(aux.opinion)) {
      throw '审批意见 必填'
    }

    var userName = $.userName;//当前登录用户
    //===循环处理提交记录====
    var abnormal_event_id_list=common.arrayList()
    var execute_bu=rows[0].execute_bu
    var abnormal_record_list=common.arrayList()
    var processing_stage=rows[0].processing_stage
    rows.forEach(function(row){
        var map = common.hashMap();
        //更改为只要是采购角色都可以审批
        if(row.processing_stage!=processing_stage){
            throw row.code+'处理阶段'+row.processing_stage_label+'不一致,不能全选处理'
        }
        var count=$.queryService.select("tm_abnormal_event_query").eq("id",row.id).ne("processing_stage",'TRINA.PUR_AUDIT').count()
        if(count>=1){
            throw '勾选的数据已被更新,请刷新页面重新操作'
        }
        abnormal_event_id_list.add(row.id)
        //查询用户信息，根据角色信息判断走那个流程
        var userDatas = $.queryService.select("tm_user_all_role_query").eq("user_gid", userName).findAll();
        logmsg("====当前登录用户"+common.toJson(userDatas))
        var count=0
        userDatas.forEach(function (userData){
            if((execute_bu=='CMBU' || execute_bu=='MMBU') &&  userData.default_role_gid!='DEFAULT.CMBU_LOGISTICS_PIAN' && userData.grt__role_gid!='DEFAULT.CMBU_LOGISTICS_PIAN'){
                count++
            }else if(execute_bu=='TBU' && userData.default_role_gid!='DEFAULT.TBU_OVERSEA_SOURCING' && userData.grt__role_gid!='DEFAULT.TBU_OVERSEA_SOURCING' && userData.default_role_gid!='DEFAULT.TBU_INLAND_SOURCING' && userData.grt__role_gid!='DEFAULT.TBU_INLAND_SOURCING'){
                count++
            }
        })
        if(count==userDatas.size()){
            //所有角色都不是采购(交付)角色
            throw '当前用户不是'+execute_bu+'采购(交付)角色,无法审批'
        }

        if(aux.pass=="Pass"){//审批通过
            map.put("status","Closed");//异常状态-关闭
            map.put("processing_stage","TRINA.SH_FIN_APPROVED");//处理阶段-处理完成

        }else{
            //驳回操作
            map.put("processing_stage","TRINA.SER_AUDIT");
            map.put("status","PurchaseReject");//异常状态-采购驳回
        }
        map.put("purchase_approver_time",$.now());//采购审批时间
        map.put("purchase_approver_name",userDatas[0].common_name);//采购审批人
        map.put("purchase_approver_user_name",userName);//采购审批人
        map.put("purchase_approver_opinion",aux.opinion);//采购审批意见
        $.queryService.createUpdate("tm_abnormal_event").set(map).eq("id", row.id).update();
        var abnormal_record_map=common.hashMap()
        abnormal_record_map.put("abnormal_event_id",row.id)
        abnormal_record_map.put("abnormal_code",row.code)
        abnormal_record_map.put("status",aux.pass=="Pass"?"TRINA.SH_PUR_APPROVED":"TRINA.SH_PUR_REJECT")
        abnormal_record_map.put("stage1","TRINA.PUR_AUDIT")
        abnormal_record_map.put("stage2",map.get("processing_stage"))
        abnormal_record_map.put("audit_user",$.userName)
        abnormal_record_map.put("audit_date",common.now())
        abnormal_record_map.put("execute_bu",row.execute_bu)
        abnormal_record_map.put("remark",aux.opinion)
        abnormal_record_map.put("shipment_no",row.shipment_no)
        abnormal_record_map.put("order_base_no",row.order_base_no)
        abnormal_record_map.put("bl_no",row.bl_no)
        abnormal_record_list.add(abnormal_record_map)
    });
    if(aux.pass=="Pass"){
        //审批通过才生成费用
        common.generate_settlement_cost_by_ab_event_cost($,rows)
    }else{
        //需要给承运商发驳回邮件
        common.reject_tm_carrier_email($,rows)
    }
    if(abnormal_record_list.size()>0){
        $.queryService.batchInsert("tm_abnormal_log",abnormal_record_list);
    }

    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")
}
/**
 异常管理--组长审批
 */
actions.abnormal_event_leader_approve_panel_submit = function($, namespace, request, response) {
    logger.info("===================组长审批开始执行提交按钮========================")
    var actionData = request.body;
    var rows = actionData.aux.rows;
    var userName = $.userName;//当前登录用户
    logger.info("=====选择的条数为======"+common.toJson(rows))
    //===循环处理提交记录====
    var abnormal_record_list=common.arrayList()
    rows.forEach(function(row){
        var map=common.hashMap();
        map.put("leader_approved","1")
        map.put("leader_approve_user_name",$.queryService.select("user").eq("user_gid",  $.userName).find().common_name);//组长审批人姓名
        map.put("leader_approve_name",$.userName)//组长审批人
        map.put("leader_approve_time",common.now());//组长审批时间
        if(map.size !== 0){
            $.queryService.createUpdate("tm_abnormal_event").set(map).eq("id", row.id).update();
        }
        var abnormal_record_map=common.hashMap()
        abnormal_record_map.put("abnormal_event_id",row.id)
        abnormal_record_map.put("abnormal_code",row.code)
        abnormal_record_map.put("status","TRINA.LEADER_APPROVED")
        abnormal_record_map.put("stage1",row.processing_stage)
        abnormal_record_map.put("stage2",row.processing_stage)
        abnormal_record_map.put("audit_user",$.userName)
        abnormal_record_map.put("audit_date",common.now())
        abnormal_record_map.put("execute_bu",row.execute_bu)
        abnormal_record_map.put("shipment_no",row.shipment_no)
        abnormal_record_map.put("order_base_no",row.order_base_no)
        abnormal_record_map.put("bl_no",row.bl_no)
        abnormal_record_list.add(abnormal_record_map)
    });
    if(abnormal_record_list.size()>0){
        $.queryService.batchInsert("tm_abnormal_log",abnormal_record_list);
    }
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")
}
