
//保存异常上报放
mobileActions.saveAppAbnormalEvent = function ($, request,  response) {
    logger.info("=========saveAppAbnormalEvent========");
     var body = request.getBody();//获取参数信息  
     var row =body.aux.rows;//基础订单数据
     var header = body.aux.addEvent;//费用头
     var linesList = body.aux.costList;//费用明细
     var userName = $.userName;//当前登录用户
     logger.info("userName=============="+userName)
      //时间转换
    if(!common.isNullOrEmptyNew(header.occur_time)){
      header.occur_time =  common.parseDateTime(header.occur_time, 'yyyy-MM-dd HH:mm:ss');
    }
      //因为app是单条数据进行处理
        var orderId="",shipmentId="";
        var blNo="",insertName;//提单号
        var bookingNo="";//托书号
        if(common.isNullOrEmptyNew(row.shipment_no)){
            //如果运单为空，则是基础订单异常
            orderId= row.id;
            insertName =  row.insert_user
        }else{
            shipmentId=row.id;
            //如果是运单，则取运输订单创建人。
          var oreList= $.queryService.select("tm_order_release").eq("order_no",row.order_no).findAll("insert_user");
          insertName = oreList.size()==0?"":oreList[0].insert_user;
        }
        blNo = row.bl_no;
        bookingNo= row.booking_no;
        //判断承运商为空
        if(common.isNullOrEmptyNew(row.carrier)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.approve_consistent.booking_order");
        }
         //查询一级异常是否存在基础数据，防止黏贴复制。
        var oneEvel= $.queryService.select("tm_level_abnorma_query").eq("des",header.one_level_abnormal).count();
            if(oneEvel==0){
                throw '一级异常不存在或者失效，请联系管理员维护对应的基础参数！'
            }

        //新增异常
        var headerMap = common.hashMap();//头表信息
        var execute_bu = row.execute_bu;
        //查询用户信息，根据角色信息判断走那个流程
        var userDate = $.queryService.select("tm_user_role_query").eq("user_gid", userName).find();
            if(userDate!=null){
                if(userDate.role__role_name=="承运商"){
                    headerMap.put("processing_stage","TRINA.SER_AUDIT");

                }else if(userDate.role__role_name=="物流"){
                    headerMap.put("processing_stage","TRINA.LOG_AUDIT");

                }else{
                   headerMap.put("processing_stage","TRINA.SER_AUDIT");
                }
            }
           
            //查询文件表
            var abnormalFileStr="";
            if(common.isNullOrEmpty(header.abnormal_file)){
                var parmList = header.abnormal_file.split('|');
                parmList.forEach(function(img) {
                   var documentList = $.queryService.select("document").eq("code", header.abnormal_file).find();
                   if(documentList!=null){
                     var auxFiles =documentList.filename +"="+ img;
                         abnormalFileStr+=auxFiles+"|";
                   }
                })
                abnormalFileStr = abnormalFileStr.replace(/\|$/, "");
            } 
          
            logger.info("header.abnormal_file============"+abnormalFileStr);
            headerMap.put("status","New");//异常状态
            headerMap.put("one_level_abnormal",header.one_level_abnormal);//一级异常
            headerMap.put("two_level_abnormal",header.two_level_abnormal);//二级异常
            headerMap.put("person_liable",header.person_liable);//责任人
            headerMap.put("occur_location",header.occur_location);//发生地点
            headerMap.put("occur_time",header.occur_time);//发生时间
            headerMap.put("abnormal_reason",header.abnormal_reason);//异常原因
            headerMap.put("abnormal_file",abnormalFileStr);//异常文件
            headerMap.put("order_base_id",orderId);//基地订单ID
            headerMap.put("order_base_no",row.order_base_no);//基地订单号
            headerMap.put("shipment_id",shipmentId);//运单id
            headerMap.put("shipment_no",row.shipment_no);//运单号
            headerMap.put("execute_bu",execute_bu);//execute_bu来源
            headerMap.put("bl_no",blNo);//提单号
            headerMap.put("booking_no",bookingNo);//托书号
            //2025/2/21 新增单据类型、创建人、工作组等
            headerMap.put("order_type",row.order_type);
            headerMap.put("business_type",row.business_type);
            headerMap.put("log_work_group",row.log_work_group);
            headerMap.put("cms_work_gourp",row.cms_work_gourp);
            headerMap.put("original_insert_user",insertName);
            headerMap.put("carrier_id",row.carrier_id);//承运商
            headerMap.put("carrier_name",row.carrier);
   
         $.queryService.insert("tm_abnormal_event", headerMap);
        //赋值
        //====费用明细====
        logger.info("linesList==="+linesList.size())
        if(linesList.size()==0){
           throw "费用明细项不能为空！"
        }
        linesList.forEach(function(aux){
            if(common.isNullOrEmpty(aux.rate_item)){
                throw "费用明细对应费用项不能为空！"
            }
            if(common.isNullOrEmpty(aux.cost_classification)){
                throw "费用大类不能为空！"
            }
            if(common.isNullOrEmpty(aux.currency)){
                throw "币种不能为空！"
            }
            //查询费用项和币种是否存在，防止复制黏贴
                var costBase= $.queryService.select("tm_abnorma_cost_base_query").eq("sou1",aux.rate_item).count();
                if(costBase==0){
                    throw '费用项不存在或者失效，请联系管理员维护对应的基础参数！'
                }
                var rateCurrency= $.queryService.select("rate_currency").eq("code",aux.currency).count();
                if(rateCurrency==0){
                    throw '币种不存在，请联系管理员维护对应的基础参数！'
                }
               //查询费用明细是否存在重复：费用类型+币种
               var billCount = $.queryService.select("tm_abnormal_event_cost").eq("rate_item", aux.rate_item).eq("currency", aux.currency).eq("abnormal_event_id",headerMap.id).findAll();
               if(billCount.size()>0){
                   throw $.getProject().getMessageSourceAccessor().getMessage("response.abnormal_new_save.rate_item")
               }
                //查询文件表
                 logger.info("header.aux============"+aux.files);
                 var fileStr="";
                if(common.isNullOrEmpty(aux.files)){
                    var parmList = aux.files.split('|');
                    parmList.forEach(function(img) {
                        var documentData = $.queryService.select("document").eq("code", img).find();
                        if(documentData!=null){
                         var auxFiles =documentData.filename +"="+ img;
                          fileStr+=auxFiles+"|";
                        }
                    })
                    fileStr = fileStr.replace(/\|$/, "");
                } 
                
               var lineMap = common.hashMap();//明细表信息
                    lineMap.put("rate_item",aux.rate_item);//费用项
                    lineMap.put("cost_classification",aux.cost_classification);//费用大类
                    lineMap.put("money",aux.money);//金额
                    lineMap.put("currency",aux.currency);//币种
                    lineMap.put("remark",aux.remark);//备注
                    lineMap.put("files",fileStr);//文件
                    lineMap.put("abnormal_event_id",headerMap.id);//关联id

                $.queryService.insert("tm_abnormal_event_cost", lineMap);
        });                                     
    //返回参数
   var map = common.hashMap();
   map.put("messageType","success");
   response.data = map;
   response.message = 'success';
}